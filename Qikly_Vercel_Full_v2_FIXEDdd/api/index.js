const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { createClient } = require("@supabase/supabase-js");
const { defaults } = require("./lib/defaults");
const { getR2Config, getPresignedR2Url, r2SignedFetch, parseBase64Image, uploadBufferToR2 } = require("./lib/r2");
const { getTelegramEnv, isTelegramAdmin, tgApi, notifyTelegramGroup, downloadTelegramPhotoToR2, escHtml } = require("./lib/telegram");

const app = express();
app.use(express.json({ limit: "14mb" }));

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").trim();
const SUPABASE_SECRET_KEY = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const supabase =
  SUPABASE_URL && SUPABASE_SECRET_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;

function requireDb() {
  if (!supabase) throw new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  return supabase;
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "placeholder",
});

const ADMIN_COOKIE = "vexion_admin";
const VIEWER_COOKIE = "vexion_session";
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || "change-this-password");
const SESSION_SECRET = String(process.env.SESSION_SECRET || ADMIN_PASSWORD);

const clean = (v, max = 4000) => String(v ?? "").trim().slice(0, max);
const cleanEmail = (v) => clean(v, 180).toLowerCase();
const money = (v) => Math.round(Number(v) || 0);

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || "")
    .split(";")
    .forEach((part) => {
      const i = part.indexOf("=");
      if (i >= 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    });
  return out;
}
function timingSafeEqualText(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
function signValue(body, secret) {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}
function createToken(prefix, id, expMs, secret) {
  const body = `${prefix}.${id}.${expMs}`;
  return `${body}.${signValue(body, secret)}`;
}
function verifyToken(token, prefix, secret) {
  const bits = String(token || "").split(".");
  if (bits.length !== 4 || bits[0] !== prefix || Number(bits[2]) < Date.now()) return null;
  const body = bits.slice(0, 3).join(".");
  if (!timingSafeEqualText(signValue(body, secret), bits[3])) return null;
  return { id: bits[1], exp: Number(bits[2]) };
}
function setCookie(res, name, value, maxAgeSec) {
  res.setHeader(
    "Set-Cookie",
    `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`
  );
}
function clearCookie(res, name) {
  setCookie(res, name, "", 0);
}
function isAdmin(req) {
  return !!verifyToken(parseCookies(req)[ADMIN_COOKIE], "admin", ADMIN_PASSWORD);
}
const guardAdmin = (req, res, next) =>
  isAdmin(req) ? next() : res.status(401).json({ error: "Admin login required." });

async function getConfigDoc(key, fallback) {
  const db = requireDb();
  const { data } = await db.from("ott_config").select("value").eq("key", key).maybeSingle();
  if (!data?.value) return fallback;
  return Array.isArray(fallback) ? (Array.isArray(data.value) ? data.value : fallback) : { ...fallback, ...data.value };
}
async function setConfigDoc(key, value) {
  const db = requireDb();
  await db.from("ott_config").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
}
async function addAdminLog(action, target = "", details = {}) {
  try {
    const db = requireDb();
    await db.from("admin_activity_logs").insert({ id: `log_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`, action, target, details });
  } catch {}
}

function mapMovie(m) {
  return {
    id: m.id,
    title: m.title,
    description: m.description || "",
    releaseYear: m.release_year || "2026",
    duration: m.duration || "",
    genres: Array.isArray(m.genres) ? m.genres : ["Drama"],
    language: m.language || "Hindi",
    audioLanguages: Array.isArray(m.audio_languages) ? m.audio_languages : ["Hindi"],
    subtitleTracks: Array.isArray(m.subtitle_tracks) ? m.subtitle_tracks : [],
    ageRating: m.age_rating || "U/A 13+",
    videoQuality: m.video_quality || "1080p Full HD",
    castMembers: Array.isArray(m.cast_members) ? m.cast_members : [],
    director: m.director || "",
    production: m.production || "",
    imdbRating: m.imdb_rating || "",
    posterUrl: m.poster_url || "",
    landscapeUrl: m.landscape_url || m.poster_url || "",
    heroUrl: m.hero_url || m.landscape_url || m.poster_url || "",
    trailerUrl: m.trailer_url || "",
    streamProvider: m.stream_provider || "r2",
    processingStatus: m.processing_status || "ready",
    licenseInfo: m.license_info || "Licensed",
    licenseExpiresAt: m.license_expires_at || null,
    isFeatured: !!m.is_featured,
    isTrending: !!m.is_trending,
    isOriginal: !!m.is_original,
    isAwardWinning: !!m.is_award_winning,
    isKids: !!m.is_kids,
    downloadable: !!m.downloadable,
    trendingRank: money(m.trending_rank),
    views: money(m.views),
    likes: money(m.likes),
    dislikes: money(m.dislikes),
    avgRating: Number(m.avg_rating || 4.5),
    ratingCount: money(m.rating_count),
    active: m.active !== false,
    createdAt: m.created_at,
  };
}

async function getViewerSession(req) {
  const rawToken = parseCookies(req)[VIEWER_COOKIE] || String(req.headers["x-vexion-token"] || "").trim();
  const parsed = verifyToken(rawToken, "code", SESSION_SECRET);
  if (!parsed) return null;
  const db = requireDb();
  const { data } = await db.from("access_codes").select("*").eq("code", parsed.id).maybeSingle();
  if (!data || data.status === "revoked") return null;
  const expMs = data.expires_at ? new Date(data.expires_at).getTime() : parsed.exp;
  if (expMs <= Date.now()) return null;
  return { code: data.code, expiresAt: new Date(expMs).toISOString(), validDays: data.valid_days };
}

async function generateUniqueAccessCode() {
  const db = requireDb();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let i = 0; i < 10; i++) {
    let code = "VX";
    for (let j = 0; j < 6; j++) code += chars[crypto.randomInt(0, chars.length)];
    const { data } = await db.from("access_codes").select("code").eq("code", code).maybeSingle();
    if (!data) return code;
  }
  return `VX${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

async function getPlans() {
  const db = requireDb();
  const { data } = await db.from("code_plans").select("*").eq("active", true).order("sort_order", { ascending: true });
  if (!data || !data.length) return defaults.plans;
  return data.map((p) => ({
    id: p.id,
    title: p.title,
    validDays: money(p.valid_days),
    price: money(p.price),
    badge: p.badge || "",
    description: p.description || "",
  }));
}

// ============================================================================
// CLOUDFLARE R2 MEDIA PROXY (Posters / Thumbnails / Subtitles)
// ============================================================================
app.get(/^\/api\/media\/(.+)$/, async (req, res) => {
  try {
    const key = decodeURIComponent(req.params[0] || "").replace(/^\/+/, "");
    if (!key || key.includes("..")) return res.status(400).send("Invalid key");
    const resp = await r2SignedFetch("GET", key);
    if (!resp.ok) return res.status(resp.status === 404 ? 404 : 502).send("Not found");
    res.setHeader("Content-Type", resp.headers.get("content-type") || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(Buffer.from(await resp.arrayBuffer()));
  } catch (e) {
    res.status(500).send(e.message);
  }
});

// ============================================================================
// PUBLIC OTT DATA & CATALOG (No Customer Login Required)
// ============================================================================
app.get("/api/public/ott", async (req, res) => {
  try {
    const db = requireDb();
    const [settings, plans, catsRes, movRes, serRes, epRes, annRes] = await Promise.all([
      getConfigDoc("settings", defaults.settings),
      getPlans().catch(() => defaults.plans),
      db.from("ott_categories").select("*").eq("active", true).order("sort_order", { ascending: true }),
      db.from("movies").select("*").eq("active", true).order("created_at", { ascending: false }),
      db.from("series").select("*").eq("active", true).order("created_at", { ascending: false }),
      db.from("episodes").select("*").eq("active", true).order("season_number", { ascending: true }).order("episode_number", { ascending: true }),
      db.from("announcements").select("*").eq("active", true).order("created_at", { ascending: false }).limit(20),
    ]);

    const now = Date.now();
    const dbMovies = (movRes.data || [])
      .filter((m) => !m.license_expires_at || new Date(m.license_expires_at).getTime() > now)
      .map(mapMovie);
    const movies = dbMovies.length ? dbMovies : defaults.movies;

    const epMap = {};
    (epRes.data || []).forEach((ep) => {
      if (!epMap[ep.series_id]) epMap[ep.series_id] = [];
      epMap[ep.series_id].push({
        id: ep.id,
        seriesId: ep.series_id,
        seasonNumber: money(ep.season_number || 1),
        episodeNumber: money(ep.episode_number || 1),
        title: ep.title,
        description: ep.description || "",
        duration: ep.duration || "42m",
        durationSeconds: money(ep.duration_seconds || 2520),
        releaseDate: ep.release_date || "",
        thumbnailUrl: ep.thumbnail_url || "",
        subtitleTracks: Array.isArray(ep.subtitle_tracks) ? ep.subtitle_tracks : [],
        introStart: money(ep.intro_start),
        introEnd: money(ep.intro_end),
        recapEnd: money(ep.recap_end),
      });
    });

    const dbSeries = (serRes.data || []).map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description || "",
      contentType: s.content_type || "series",
      releaseYear: s.release_year || "2026",
      genres: Array.isArray(s.genres) ? s.genres : ["Drama"],
      language: s.language || "Hindi",
      audioLanguages: Array.isArray(s.audio_languages) ? s.audio_languages : ["Hindi"],
      subtitleLanguages: Array.isArray(s.subtitle_languages) ? s.subtitle_languages : ["English"],
      ageRating: s.age_rating || "U/A 16+",
      castMembers: Array.isArray(s.cast_members) ? s.cast_members : [],
      director: s.director || "",
      posterUrl: s.poster_url || "",
      bannerUrl: s.banner_url || s.poster_url || "",
      trailerUrl: s.trailer_url || "",
      isFeatured: !!s.is_featured,
      isTrending: !!s.is_trending,
      isOriginal: !!s.is_original,
      isKids: !!s.is_kids,
      trendingRank: money(s.trending_rank),
      avgRating: Number(s.avg_rating || 4.6),
      episodes: epMap[s.id] || [],
    }));
    const series = dbSeries.length ? dbSeries : defaults.series;

    const categories =
      catsRes.data && catsRes.data.length
        ? catsRes.data.map((c) => c.name)
        : defaults.genres;

    const viewerSession = await getViewerSession(req).catch(() => null);

    res.set("Cache-Control", "no-store");
    res.json({
      settings,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
      plans,
      categories,
      movies,
      series,
      announcements: annRes.data || [],
      accessUnlocked: settings.accessMode !== "code" || !!viewerSession,
      viewerSession,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Secure Stream URL Endpoint (Returns Private 15-min R2 Signed URL or HLS URL)
app.get("/api/stream/:type/:id", async (req, res) => {
  try {
    const db = requireDb();
    const settings = await getConfigDoc("settings", defaults.settings);
    if (settings.accessMode === "code") {
      const sess = await getViewerSession(req);
      if (!sess) return res.status(401).json({ error: "Access code required to play this title." });
    }

    const type = String(req.params.type || "movie");
    const id = clean(req.params.id, 100);

    let record = null;
    if (type === "episode") {
      const { data } = await db.from("episodes").select("*").eq("id", id).maybeSingle();
      if (data) {
        record = data;
        await db.from("episodes").update({ views: money(data.views) + 1 }).eq("id", id);
      } else {
        for (const s of defaults.series) {
          const ep = s.episodes.find((e) => e.id === id);
          if (ep) record = ep;
        }
      }
    } else {
      const { data } = await db.from("movies").select("*").eq("id", id).maybeSingle();
      if (data) {
        record = data;
        await db.from("movies").update({ views: money(data.views) + 1 }).eq("id", id);
      } else {
        record = defaults.movies.find((m) => m.id === id) || null;
      }
    }

    if (!record) return res.status(404).json({ error: "Video not found." });

    let streamUrl = clean(record.hls_url || record.hlsUrl || record.video_url || record.videoUrl, 1500);
    if (record.video_key) {
      streamUrl = getPresignedR2Url("GET", record.video_key, { expiresIn: 900 });
    }
    if (!streamUrl) return res.status(404).json({ error: "Video stream unavailable." });

    res.set("Cache-Control", "no-store");
    res.json({ ok: true, streamUrl, isHls: streamUrl.includes(".m3u8") });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Device-based Ratings & Analytics (No Customer Accounts)
app.get("/api/ratings/:id", async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db
      .from("content_ratings")
      .select("*")
      .eq("content_id", clean(req.params.id, 100))
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(30);
    res.json({ ratings: data || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/ratings", async (req, res) => {
  try {
    const db = requireDb();
    const { contentType = "movie", contentId, deviceId, reaction = "", stars = 0, comment = "" } = req.body || {};
    if (!contentId || !deviceId) return res.status(400).json({ error: "Content and device ID required." });
    const id = `rat_${contentId}_${clean(deviceId, 40)}`;
    await db.from("content_ratings").upsert(
      {
        id,
        content_type: clean(contentType, 20),
        content_id: clean(contentId, 80),
        device_id: clean(deviceId, 80),
        reaction: clean(reaction, 20),
        stars: Math.max(0, Math.min(5, money(stars))),
        comment: clean(comment, 500),
      },
      { onConflict: "id" }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/analytics/watch", async (req, res) => {
  try {
    const db = requireDb();
    const { contentType = "movie", contentId, deviceType = "mobile", watchSeconds = 0, completed = false } = req.body || {};
    if (!contentId) return res.json({ ok: true });
    await db.from("watch_sessions").insert({
      id: `ws_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      content_type: clean(contentType, 20),
      content_id: clean(contentId, 80),
      device_type: clean(deviceType, 20),
      watch_seconds: money(watchSeconds),
      completed: !!completed,
    });
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

// ============================================================================
// ACCESS CODE & RAZORPAY SELF-SERVE PASS GENERATION
// ============================================================================
app.post("/api/code/logout", (req, res) => {
  clearCookie(res, VIEWER_COOKIE);
  res.json({ ok: true });
});

app.post("/api/code/redeem", async (req, res) => {
  try {
    const db = requireDb();
    const code = clean(req.body.code, 30).toUpperCase().replace(/\s+/g, "");
    if (!code) return res.status(400).json({ error: "Enter an access code." });
    const { data: row } = await db.from("access_codes").select("*").eq("code", code).maybeSingle();
    if (!row) return res.status(404).json({ error: "Invalid access code." });
    if (row.status === "revoked") return res.status(403).json({ error: "This code has been revoked." });

    const nowMs = Date.now();
    let expMs = row.expires_at ? new Date(row.expires_at).getTime() : 0;
    if (row.status === "used") {
      const cur = await getViewerSession(req);
      if (cur?.code === code && expMs > nowMs) {
        const tok = createToken("code", code, expMs, SESSION_SECRET);
        return res.json({ ok: true, code, expiresAt: new Date(expMs).toISOString(), token: tok });
      }
      return res.status(403).json({ error: expMs <= nowMs ? "This code has expired." : "Code already used on another device." });
    }

    const days = Math.max(1, money(row.valid_days || 1));
    expMs = nowMs + days * 86400000;
    await db
      .from("access_codes")
      .update({ status: "used", activated_at: new Date(nowMs).toISOString(), expires_at: new Date(expMs).toISOString() })
      .eq("code", code);

    const tok = createToken("code", code, expMs, SESSION_SECRET);
    setCookie(res, VIEWER_COOKIE, tok, days * 86400);
    res.json({ ok: true, code, expiresAt: new Date(expMs).toISOString(), token: tok });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/code/create-order", async (req, res) => {
  try {
    const db = requireDb();
    const plans = await getPlans();
    const plan = plans.find((p) => p.id === clean(req.body.planId, 80));
    if (!plan) return res.status(404).json({ error: "Pass plan not found." });
    const rzpOrder = await razorpay.orders.create({
      amount: money(plan.price) * 100,
      currency: "INR",
      receipt: `vx_${Date.now()}`,
    });
    const orderId = `co_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    await db.from("code_orders").insert({
      id: orderId,
      plan_id: plan.id,
      valid_days: plan.validDays,
      amount: money(plan.price),
      buyer_name: clean(req.body.buyerName, 100),
      buyer_email: cleanEmail(req.body.buyerEmail),
      buyer_phone: clean(req.body.buyerPhone, 20),
      razorpay_order_id: rzpOrder.id,
      status: "created",
    });
    res.json({ ok: true, orderId, razorpayOrderId: rzpOrder.id, amount: rzpOrder.amount });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/code/verify-payment", async (req, res) => {
  try {
    const db = requireDb();
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (!timingSafeEqualText(expected, razorpay_signature)) return res.status(400).json({ error: "Invalid payment signature." });

    const { data: order } = await db.from("code_orders").select("*").eq("id", orderId).maybeSingle();
    if (!order || order.razorpay_order_id !== razorpay_order_id) return res.status(404).json({ error: "Order not found." });
    if (order.status === "completed" && order.generated_code) {
      return res.json({ ok: true, code: order.generated_code, validDays: order.valid_days });
    }

    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.status !== "captured" || money(payment.amount) !== money(order.amount) * 100) {
      return res.status(400).json({ error: "Payment not captured." });
    }

    const code = await generateUniqueAccessCode();
    await db.from("access_codes").insert({
      code,
      valid_days: money(order.valid_days || 1),
      status: "active",
      source: "razorpay",
      buyer_name: order.buyer_name,
      buyer_email: order.buyer_email,
      buyer_phone: order.buyer_phone,
      amount_paid: money(order.amount),
      payment_id: razorpay_payment_id,
    });
    await db.from("code_orders").update({ status: "completed", razorpay_payment_id, generated_code: code }).eq("id", order.id);

    await notifyTelegramGroup(
      `🎟️ <b>Access Code Purchased</b>\n🔑 Code: <code>${code}</code>\n⏳ ${order.valid_days} Day(s) • 💰 ₹${order.amount}`,
      { req }
    );
    res.json({ ok: true, code, validDays: order.valid_days });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// ADMIN AUTH & COMPLETE OTT MANAGEMENT
// ============================================================================
app.post("/api/admin/login", (req, res) => {
  const password = String(req.body.password || "");
  if (!timingSafeEqualText(password, ADMIN_PASSWORD)) return res.status(401).json({ error: "Wrong admin password." });
  setCookie(res, ADMIN_COOKIE, createToken("admin", "panel", Date.now() + 12 * 3600 * 1000, ADMIN_PASSWORD), 12 * 3600);
  res.json({ ok: true });
});
app.post("/api/admin/logout", (req, res) => {
  clearCookie(res, ADMIN_COOKIE);
  res.json({ ok: true });
});
app.get("/api/admin/me", (req, res) => res.json({ authenticated: isAdmin(req) }));

app.get("/api/admin/data", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const [settings, plansRes, catsRes, movRes, serRes, epRes, codesRes, annRes, wsRes, logsRes] = await Promise.all([
      getConfigDoc("settings", defaults.settings),
      db.from("code_plans").select("*").order("sort_order", { ascending: true }).order("price", { ascending: true }),
      db.from("ott_categories").select("*").order("sort_order", { ascending: true }),
      db.from("movies").select("*").order("created_at", { ascending: false }),
      db.from("series").select("*").order("created_at", { ascending: false }),
      db.from("episodes").select("*").order("season_number", { ascending: true }).order("episode_number", { ascending: true }),
      db.from("access_codes").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("announcements").select("*").order("created_at", { ascending: false }),
      db.from("watch_sessions").select("*").order("created_at", { ascending: false }).limit(200),
      db.from("admin_activity_logs").select("*").order("created_at", { ascending: false }).limit(50),
    ]);

    const movies = movRes.data || [];
    const totalViews = movies.reduce((s, m) => s + money(m.views), 0) + (epRes.data || []).reduce((s, e) => s + money(e.views), 0);

    res.set("Cache-Control", "no-store");
    const adminPlans = (plansRes.data && plansRes.data.length)
      ? plansRes.data.map((p) => ({
          id: p.id,
          title: p.title,
          validDays: money(p.valid_days),
          price: money(p.price),
          badge: p.badge || "",
          description: p.description || "",
          active: p.active !== false,
        }))
      : defaults.plans;

    res.json({
      settings,
      plans: adminPlans,
      r2: { configured: getR2Config().configured, bucket: getR2Config().bucket },
      telegram: { botConfigured: !!getTelegramEnv().token, groupConfigured: !!getTelegramEnv().groupId },
      categories: catsRes.data || [],
      movies,
      series: serRes.data || [],
      episodes: epRes.data || [],
      codes: codesRes.data || [],
      announcements: annRes.data || [],
      logs: logsRes.data || [],
      stats: {
        totalMovies: movies.length,
        totalSeries: (serRes.data || []).length,
        totalEpisodes: (epRes.data || []).length,
        totalViews,
        watchSessions: (wsRes.data || []).length,
        activeCodes: (codesRes.data || []).filter((c) => c.status === "active").length,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/upload-poster", guardAdmin, async (req, res) => {
  try {
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const up = await uploadBufferToR2(buffer, { folder: "posters", ext, contentType: mime, prefix: "ott" });
    res.json({ ok: true, posterUrl: up.url, key: up.key });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/r2-presign-upload", guardAdmin, (req, res) => {
  try {
    const fileName = clean(req.body.fileName, 160) || "video.mp4";
    const contentType = clean(req.body.contentType, 100) || "video/mp4";
    const ext = (fileName.split(".").pop() || "mp4").replace(/[^a-z0-9]/gi, "").toLowerCase() || "mp4";
    const key = `ott_videos/vid_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const uploadUrl = getPresignedR2Url("PUT", key, { expiresIn: 3600, contentType });
    res.json({ ok: true, key, uploadUrl, contentType });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/movie", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const id = clean(b.id, 80) || `mov_${Date.now()}`;
    const row = {
      id,
      title: clean(b.title, 180),
      description: clean(b.description, 2500),
      release_year: clean(b.releaseYear, 10) || "2026",
      duration: clean(b.duration, 40),
      genres: Array.isArray(b.genres) && b.genres.length ? b.genres : ["Drama"],
      language: clean(b.language, 40) || "Hindi",
      audio_languages: Array.isArray(b.audioLanguages) ? b.audioLanguages : ["Hindi", "English"],
      age_rating: clean(b.ageRating, 20) || "U/A 13+",
      video_quality: clean(b.videoQuality, 40) || "1080p Full HD",
      cast_members: Array.isArray(b.castMembers) ? b.castMembers : [],
      director: clean(b.director, 100),
      production: clean(b.production, 100),
      imdb_rating: clean(b.imdbRating, 10),
      poster_url: clean(b.posterUrl, 1200),
      landscape_url: clean(b.landscapeUrl || b.posterUrl, 1200),
      hero_url: clean(b.heroUrl || b.landscapeUrl || b.posterUrl, 1200),
      trailer_url: clean(b.trailerUrl, 1200),
      video_key: clean(b.videoKey, 500),
      video_url: clean(b.videoUrl, 1500),
      hls_url: clean(b.hlsUrl, 1500),
      license_info: clean(b.licenseInfo, 200) || "Original / Licensed",
      license_expires_at: b.licenseExpiresAt ? new Date(b.licenseExpiresAt).toISOString() : null,
      is_featured: !!b.isFeatured,
      is_trending: !!b.isTrending,
      is_original: !!b.isOriginal,
      is_award_winning: !!b.isAwardWinning,
      is_kids: !!b.isKids,
      trending_rank: money(b.trendingRank),
      active: b.active !== false,
      updated_at: new Date().toISOString(),
    };
    if (!row.title) return res.status(400).json({ error: "Movie title is required." });
    const { error: movErr } = await db.from("movies").upsert(row, { onConflict: "id" });
    if (movErr) throw new Error(movErr.message);
    await addAdminLog("save_movie", id, { title: row.title });
    if (b.notifyGroup !== false) {
      try {
        await notifyTelegramGroup(`🎬 <b>${escHtml(row.title)}</b> (${escHtml(row.release_year)})\n${escHtml(row.description.slice(0, 240))}`, { photoUrl: row.poster_url, req });
      } catch {}
    }
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-movie", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.body.id, 80);
    const { error: delErr } = await db.from("movies").delete().eq("id", id);
    if (delErr) throw new Error(delErr.message);
    await addAdminLog("delete_movie", id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/series", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const id = clean(b.id, 80) || `ser_${Date.now()}`;
    const { error: serErr } = await db.from("series").upsert(
      {
        id,
        title: clean(b.title, 180),
        description: clean(b.description, 2500),
        content_type: clean(b.contentType, 20) || "series",
        release_year: clean(b.releaseYear, 10) || "2026",
        genres: Array.isArray(b.genres) && b.genres.length ? b.genres : ["Drama"],
        language: clean(b.language, 40) || "Hindi",
        age_rating: clean(b.ageRating, 20) || "U/A 16+",
        poster_url: clean(b.posterUrl, 1200),
        banner_url: clean(b.bannerUrl || b.posterUrl, 1200),
        trailer_url: clean(b.trailerUrl, 1200),
        is_featured: !!b.isFeatured,
        is_trending: !!b.isTrending,
        is_original: !!b.isOriginal,
        is_kids: !!b.isKids,
        active: b.active !== false,
      },
      { onConflict: "id" }
    );
    if (serErr) throw new Error(serErr.message);
    await addAdminLog("save_series", id, { title: b.title });
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/episode", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const seriesId = clean(b.seriesId, 80);
    const seasonNumber = Math.max(1, money(b.seasonNumber || 1));
    const seasonId = `${seriesId}_s${seasonNumber}`;
    await db.from("seasons").upsert({ id: seasonId, series_id: seriesId, season_number: seasonNumber, title: `Season ${seasonNumber}` }, { onConflict: "id" });

    const id = clean(b.id, 80) || `ep_${Date.now()}`;
    const { error: epErr } = await db.from("episodes").upsert(
      {
        id,
        series_id: seriesId,
        season_id: seasonId,
        season_number: seasonNumber,
        episode_number: Math.max(1, money(b.episodeNumber || 1)),
        title: clean(b.title, 180),
        description: clean(b.description, 1500),
        duration: clean(b.duration, 30) || "42m",
        thumbnail_url: clean(b.thumbnailUrl, 1200),
        video_key: clean(b.videoKey, 500),
        video_url: clean(b.videoUrl, 1500),
        hls_url: clean(b.hlsUrl, 1500),
        intro_start: money(b.introStart || 0),
        intro_end: money(b.introEnd || 45),
        recap_end: money(b.recapEnd || 0),
      },
      { onConflict: "id" }
    );
    if (epErr) throw new Error(epErr.message);
    await addAdminLog("save_episode", id, { seriesId, seasonNumber });
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/code/generate", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const validDays = Math.max(1, money(req.body.validDays || 1));
    const count = Math.max(1, Math.min(25, money(req.body.count || 1)));
    const created = [];
    for (let i = 0; i < count; i++) {
      const code = await generateUniqueAccessCode();
      await db.from("access_codes").insert({ code, valid_days: validDays, status: "active", source: "admin" });
      created.push(code);
    }
    res.json({ ok: true, codes: created });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/code/delete", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("access_codes").delete().eq("code", clean(req.body.code, 30).toUpperCase());
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/plan", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const id = clean(b.id, 60) || `pass-${Date.now()}`;
    const { error } = await db.from("code_plans").upsert(
      {
        id,
        title: clean(b.title, 100),
        valid_days: Math.max(1, money(b.validDays || 1)),
        price: Math.max(1, money(b.price || 29)),
        badge: clean(b.badge, 30),
        description: clean(b.description, 240),
        active: b.active !== false,
      },
      { onConflict: "id" }
    );
    if (error) throw new Error(error.message);
    await addAdminLog("save_plan", id, { title: b.title });
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/plan/delete", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.body.id, 60);
    if (!id) return res.status(400).json({ error: "Plan ID required." });
    const { error } = await db.from("code_plans").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await addAdminLog("delete_plan", id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/announcement", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const { error: annErr } = await db.from("announcements").insert({
      id: `ann_${Date.now()}`,
      title: clean(b.title, 160),
      message: clean(b.message, 800),
      type: clean(b.type, 30) || "release",
    });
    if (annErr) throw new Error(annErr.message);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/settings", guardAdmin, async (req, res) => {
  try {
    const cur = await getConfigDoc("settings", defaults.settings);
    await setConfigDoc("settings", { ...cur, ...(req.body || {}) });
    await addAdminLog("update_settings");
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/setup", guardAdmin, async (req, res) => {
  try {
    const proto = req.headers["x-forwarded-proto"] || "https";
    const webhookUrl = `${proto}://${req.headers.host}/api/telegram/webhook`;
    await tgApi("setWebhook", { url: webhookUrl, allowed_updates: ["message", "callback_query"] });
    res.json({ ok: true, webhookUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/broadcast", guardAdmin, async (req, res) => {
  try {
    const ok = await notifyTelegramGroup(`📢 <b>VEXION Update</b>\n\n${escHtml(clean(req.body.message, 3000))}`, { req });
    if (!ok) return res.status(400).json({ error: "Telegram bot/group not configured." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/telegram/webhook", async (req, res) => {
  try {
    const db = requireDb();
    const msg = req.body?.message;
    if (!msg) return res.json({ ok: true });
    const chatId = msg.chat?.id;
    const fromId = msg.from?.id;
    const rawText = clean(msg.text || msg.caption || "", 3500);
    if (!rawText.startsWith("/")) return res.json({ ok: true });
    const [rawCmd] = rawText.split(/\s+/);
    const cmd = rawCmd.split("@")[0].toLowerCase();
    const argText = rawText.slice(rawCmd.length).trim();

    if (cmd === "/myid") {
      await tgApi("sendMessage", { chat_id: chatId, text: `🆔 User: <code>${fromId}</code>\n💬 Chat: <code>${chatId}</code>`, parse_mode: "HTML" });
      return res.json({ ok: true });
    }
    if (!isTelegramAdmin(fromId)) {
      await tgApi("sendMessage", { chat_id: chatId, text: `⛔ Add <code>${fromId}</code> to TELEGRAM_ADMIN_IDS.`, parse_mode: "HTML" });
      return res.json({ ok: true });
    }
    if (cmd === "/gencode") {
      const days = Math.max(1, money(argText || 1));
      const code = await generateUniqueAccessCode();
      await db.from("access_codes").insert({ code, valid_days: days, status: "active", source: "telegram" });
      await tgApi("sendMessage", { chat_id: chatId, text: `🔑 Code: <code>${code}</code> (${days}d)`, parse_mode: "HTML" });
    } else if (cmd === "/addmovie") {
      const parts = argText.split("|").map((s) => s.trim());
      if (parts.length >= 3) {
        let posterUrl = parts[3] || "";
        if (msg.photo?.length) posterUrl = (await downloadTelegramPhotoToR2(msg.photo)).url;
        await db.from("movies").insert({
          id: `mov_${Date.now()}`,
          title: parts[0],
          genres: [parts[1] || "Drama"],
          video_url: parts[2],
          poster_url: posterUrl,
          description: parts[4] || "",
        });
        await tgApi("sendMessage", { chat_id: chatId, text: `✅ Added movie: <b>${escHtml(parts[0])}</b>`, parse_mode: "HTML" });
      }
    } else if (cmd === "/broadcast" && argText) {
      await notifyTelegramGroup(`📢 ${escHtml(argText)}`, { req });
      await tgApi("sendMessage", { chat_id: chatId, text: "✅ Broadcast sent!" });
    }
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

app.get("/api/health", (req, res) =>
  res.json({ ok: true, supabaseConfigured: !!(SUPABASE_URL && SUPABASE_SECRET_KEY), r2Configured: getR2Config().configured })
);

module.exports = app;
