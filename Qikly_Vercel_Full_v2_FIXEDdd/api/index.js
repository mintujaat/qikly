const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { createClient } = require("@supabase/supabase-js");
const {
  getR2Config,
  getPresignedR2Url,
  r2SignedFetch,
  parseBase64Image,
  uploadBufferToR2,
} = require("./lib/r2");
const {
  getTelegramEnv,
  isTelegramAdmin,
  tgApi,
  notifyTelegramGroup,
  downloadTelegramPhotoToR2,
  escHtml,
} = require("./lib/telegram");

const app = express();
app.use(express.json({ limit: "14mb" }));

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").trim();
const SUPABASE_SECRET_KEY = String(
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ""
).trim();

const supabase =
  SUPABASE_URL && SUPABASE_SECRET_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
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

const defaultPlans = [
  { id: "pass-1d", title: "1 Day Express Pass", validDays: 1, price: 29, badge: "QUICK", description: "24 hours unlimited private HD streaming", active: true, sortOrder: 1 },
  { id: "pass-7d", title: "7 Days Weekly Pass", validDays: 7, price: 99, badge: "POPULAR", description: "Full week unlimited access on mobile & desktop", active: true, sortOrder: 2 },
  { id: "pass-30d", title: "30 Days VIP Pass", validDays: 30, price: 249, badge: "BEST VALUE", description: "30 days full access + priority streaming", active: true, sortOrder: 3 },
];

const defaultCategories = [
  { id: "cat-featured", name: "Featured", sortOrder: 1 },
  { id: "cat-action", name: "Action", sortOrder: 2 },
  { id: "cat-drama", name: "Drama", sortOrder: 3 },
  { id: "cat-short", name: "Short Films", sortOrder: 4 },
];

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

async function getViewerSession(req) {
  const parsed = verifyToken(parseCookies(req)[VIEWER_COOKIE], "code", SESSION_SECRET);
  if (!parsed) return null;
  const db = requireDb();
  const { data } = await db.from("access_codes").select("*").eq("code", parsed.id).maybeSingle();
  if (!data || data.status === "revoked") return null;
  const expMs = data.expires_at ? new Date(data.expires_at).getTime() : parsed.exp;
  if (expMs <= Date.now()) return null;
  return { code: data.code, expiresAt: new Date(expMs).toISOString(), validDays: data.valid_days };
}

async function guardViewer(req, res, next) {
  try {
    const sess = await getViewerSession(req);
    if (!sess) return res.status(401).json({ error: "Valid access code required." });
    req.viewer = sess;
    next();
  } catch (e) {
    next(e);
  }
}

async function generateUniqueAccessCode() {
  const db = requireDb();
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = "VX";
    for (let i = 0; i < 6; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    const { data } = await db.from("access_codes").select("code").eq("code", code).maybeSingle();
    if (!data) return code;
  }
  return `VX${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

async function getPlans() {
  const db = requireDb();
  const { data } = await db
    .from("code_plans")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (!data || !data.length) return defaultPlans;
  return data.map((p) => ({
    id: p.id,
    title: p.title,
    validDays: money(p.valid_days),
    price: money(p.price),
    badge: p.badge || "",
    description: p.description || "",
    active: p.active !== false,
    sortOrder: money(p.sort_order),
  }));
}

// ============================================================================
// CLOUDFLARE R2 POSTER PROXY (/api/media/*)
// ============================================================================
app.get(/^\/api\/media\/(.+)$/, async (req, res) => {
  try {
    const key = decodeURIComponent(req.params[0] || "").replace(/^\/+/, "");
    if (!key || key.includes("..")) return res.status(400).send("Invalid key");
    const resp = await r2SignedFetch("GET", key);
    if (!resp.ok) return res.status(resp.status === 404 ? 404 : 502).send("Media not found");
    res.setHeader("Content-Type", resp.headers.get("content-type") || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(Buffer.from(await resp.arrayBuffer()));
  } catch (e) {
    res.status(500).send(e.message);
  }
});

// ============================================================================
// PUBLIC CONFIG, PLANS & SELF-SERVE ACCESS CODE PURCHASE
// ============================================================================
app.get("/api/public/config", async (req, res) => {
  try {
    const plans = await getPlans().catch(() => defaultPlans);
    res.json({
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
      r2Configured: getR2Config().configured,
      telegramConfigured: !!getTelegramEnv().token,
      plans,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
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
      // Allow re-entering same active code if not expired? In single-use model, check if user already has cookie or reject if used elsewhere
      const currentSess = await getViewerSession(req);
      if (currentSess?.code === code && expMs > nowMs) {
        return res.json({ ok: true, code, expiresAt: new Date(expMs).toISOString() });
      }
      if (expMs <= nowMs) return res.status(403).json({ error: "This code has expired." });
      return res.status(403).json({ error: "This code has already been used on another device." });
    }

    const days = Math.max(1, money(row.valid_days || 1));
    expMs = nowMs + days * 24 * 60 * 60 * 1000;
    const expIso = new Date(expMs).toISOString();

    await db
      .from("access_codes")
      .update({
        status: "used",
        activated_at: new Date(nowMs).toISOString(),
        expires_at: expIso,
      })
      .eq("code", code);

    setCookie(res, VIEWER_COOKIE, createToken("code", code, expMs, SESSION_SECRET), days * 24 * 60 * 60);
    res.json({ ok: true, code, validDays: days, expiresAt: expIso });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to verify code." });
  }
});

app.get("/api/code/session", async (req, res) => {
  try {
    const sess = await getViewerSession(req);
    if (!sess) return res.json({ authenticated: false });
    res.json({ authenticated: true, ...sess });
  } catch {
    res.json({ authenticated: false });
  }
});

app.post("/api/code/logout", (req, res) => {
  clearCookie(res, VIEWER_COOKIE);
  res.json({ ok: true });
});

// Self-Serve: Create Razorpay Order for Access Code
app.post("/api/code/create-order", async (req, res) => {
  try {
    const db = requireDb();
    const planId = clean(req.body.planId, 80);
    const buyerName = clean(req.body.buyerName, 100);
    const buyerEmail = cleanEmail(req.body.buyerEmail);
    const buyerPhone = clean(req.body.buyerPhone, 20);

    const plans = await getPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return res.status(404).json({ error: "Pass plan not found." });

    const amount = money(plan.price);
    const rzpOrder = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: `vx_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      notes: { planId: plan.id, validDays: String(plan.validDays) },
    });

    const orderId = `co_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    await db.from("code_orders").insert({
      id: orderId,
      plan_id: plan.id,
      valid_days: plan.validDays,
      amount,
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
      razorpay_order_id: rzpOrder.id,
      status: "created",
    });

    res.json({
      ok: true,
      orderId,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: "INR",
      plan,
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to create payment order." });
  }
});

// Self-Serve: Verify Razorpay Payment & Auto-Generate Access Code
app.post("/api/code/verify-payment", async (req, res) => {
  try {
    const db = requireDb();
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Incomplete payment verification data." });
    }

    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (!timingSafeEqualText(expected, razorpay_signature)) {
      return res.status(400).json({ error: "Payment signature verification failed." });
    }

    const { data: order } = await db.from("code_orders").select("*").eq("id", orderId).maybeSingle();
    if (!order || order.razorpay_order_id !== razorpay_order_id) {
      return res.status(404).json({ error: "Code order not found." });
    }

    if (order.status === "completed" && order.generated_code) {
      return res.json({ ok: true, code: order.generated_code, validDays: order.valid_days });
    }

    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.status !== "captured" || payment.order_id !== razorpay_order_id) {
      return res.status(400).json({ error: "Payment was not captured." });
    }
    if (money(payment.amount) !== money(order.amount) * 100) {
      return res.status(400).json({ error: "Payment amount mismatch." });
    }

    const code = await generateUniqueAccessCode();
    await db.from("access_codes").insert({
      code,
      valid_days: money(order.valid_days || 1),
      status: "active",
      source: "razorpay",
      buyer_name: order.buyer_name || "",
      buyer_email: order.buyer_email || "",
      buyer_phone: order.buyer_phone || "",
      amount_paid: money(order.amount),
      payment_id: razorpay_payment_id,
    });

    await db
      .from("code_orders")
      .update({
        status: "completed",
        razorpay_payment_id,
        generated_code: code,
      })
      .eq("id", order.id);

    await notifyTelegramGroup(
      `🎟️ <b>New Access Code Purchased!</b>\n🔑 Code: <code>${code}</code>\n⏳ Validity: <b>${order.valid_days} Day(s)</b>\n💰 Paid: <b>₹${money(
        order.amount
      )}</b>\n👤 Buyer: ${escHtml(order.buyer_name || order.buyer_email || "Viewer")}`,
      { req }
    );

    res.json({ ok: true, code, validDays: order.valid_days });
  } catch (e) {
    res.status(500).json({ error: e.message || "Payment verification failed." });
  }
});

// ============================================================================
// PROTECTED STREAMING ROUTES (Requires Active Access Code Session)
// ============================================================================
app.get("/api/movies", guardViewer, async (req, res) => {
  try {
    const db = requireDb();
    const [catsRes, movRes] = await Promise.all([
      db.from("movie_categories").select("*").order("sort_order", { ascending: true }),
      db.from("movies").select("*").eq("active", true).order("created_at", { ascending: false }),
    ]);

    const categories =
      catsRes.data && catsRes.data.length
        ? catsRes.data.map((c) => ({ id: c.id, name: c.name, sortOrder: money(c.sort_order) }))
        : defaultCategories;

    const movies = (movRes.data || []).map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description || "",
      category: m.category || "Featured",
      trendingRank: money(m.trending_rank),
      duration: m.duration || "",
      releaseYear: m.release_year || "",
      posterUrl: m.poster_url || "",
      views: money(m.views),
      createdAt: m.created_at,
    }));

    res.json({ categories, movies, session: req.viewer });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/movies/:id/stream", guardViewer, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.params.id, 80);
    const { data: movie } = await db.from("movies").select("*").eq("id", id).eq("active", true).maybeSingle();
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    await db.from("movies").update({ views: money(movie.views) + 1 }).eq("id", id);

    let streamUrl = clean(movie.video_url, 1500);
    if (movie.video_key) {
      // 15-minute Private Signed R2 URL — zero lag, zero egress fee, expires automatically!
      streamUrl = getPresignedR2Url("GET", movie.video_key, { expiresIn: 900 });
    }
    if (!streamUrl) return res.status(404).json({ error: "Video source missing." });

    res.json({ ok: true, streamUrl, expiresIn: 900 });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load stream." });
  }
});

// ============================================================================
// ADMIN AUTH & MANAGEMENT
// ============================================================================
app.post("/api/admin/login", (req, res) => {
  const password = String(req.body.password || "");
  if (!timingSafeEqualText(password, ADMIN_PASSWORD)) return res.status(401).json({ error: "Wrong password." });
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
    const [codesRes, plans, catsRes, moviesRes, ordersRes] = await Promise.all([
      db.from("access_codes").select("*").order("created_at", { ascending: false }).limit(300),
      getPlans(),
      db.from("movie_categories").select("*").order("sort_order", { ascending: true }),
      db.from("movies").select("*").order("created_at", { ascending: false }),
      db.from("code_orders").select("*").eq("status", "completed").order("created_at", { ascending: false }).limit(100),
    ]);

    const codes = codesRes.data || [];
    const orders = ordersRes.data || [];
    const totalSales = orders.reduce((s, o) => s + money(o.amount), 0);

    res.set("Cache-Control", "no-store");
    res.json({
      r2: { configured: getR2Config().configured, bucket: getR2Config().bucket },
      telegram: {
        botConfigured: !!getTelegramEnv().token,
        groupConfigured: !!getTelegramEnv().groupId,
      },
      stats: {
        totalMovies: (moviesRes.data || []).length,
        activeCodes: codes.filter((c) => c.status === "active").length,
        usedCodes: codes.filter((c) => c.status !== "active").length,
        totalSales,
      },
      codes,
      plans,
      categories: catsRes.data && catsRes.data.length ? catsRes.data : defaultCategories,
      movies: moviesRes.data || [],
      orders,
    });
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

app.post("/api/admin/code/revoke", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const code = clean(req.body.code, 30).toUpperCase();
    await db.from("access_codes").update({ status: "revoked" }).eq("code", code);
    res.json({ ok: true });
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
    await db.from("code_plans").upsert(
      {
        id,
        title: clean(b.title, 100),
        valid_days: Math.max(1, money(b.validDays || 1)),
        price: Math.max(1, money(b.price || 29)),
        badge: clean(b.badge, 30),
        description: clean(b.description, 240),
        active: b.active !== false,
        sort_order: money(b.sortOrder || 1),
      },
      { onConflict: "id" }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-plan", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("code_plans").delete().eq("id", clean(req.body.id, 60));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/category", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const name = clean(req.body.name, 80);
    if (!name) return res.status(400).json({ error: "Category name required." });
    await db.from("movie_categories").upsert(
      { id: `cat_${Date.now()}`, name, sort_order: money(req.body.sortOrder || 1) },
      { onConflict: "name" }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-category", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("movie_categories").delete().eq("id", clean(req.body.id, 80));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Upload Poster -> R2
app.post("/api/admin/upload-poster", guardAdmin, async (req, res) => {
  try {
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const up = await uploadBufferToR2(buffer, { folder: "posters", ext, contentType: mime, prefix: "poster" });
    res.json({ ok: true, posterUrl: up.url, key: up.key });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Direct Browser-to-R2 Presigned PUT URL for large video files (up to 5GB!)
app.post("/api/admin/r2-presign-upload", guardAdmin, (req, res) => {
  try {
    const fileName = clean(req.body.fileName, 160) || "movie.mp4";
    const contentType = clean(req.body.contentType, 100) || "video/mp4";
    const ext = (fileName.split(".").pop() || "mp4").replace(/[^a-z0-9]/gi, "").toLowerCase() || "mp4";
    const key = `movies/mov_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;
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
    const isNew = !clean(b.id, 80);
    const id = clean(b.id, 80) || `mov_${Date.now()}`;
    const row = {
      id,
      title: clean(b.title, 180),
      description: clean(b.description, 2000),
      category: clean(b.category, 80) || "Featured",
      trending_rank: Math.max(0, money(b.trendingRank || 0)),
      duration: clean(b.duration, 40),
      release_year: clean(b.releaseYear, 10),
      poster_url: clean(b.posterUrl, 1200),
      video_key: clean(b.videoKey, 500),
      video_url: clean(b.videoUrl, 1500),
      active: b.active !== false,
      updated_at: new Date().toISOString(),
    };
    if (!row.title || (!row.video_key && !row.video_url)) {
      return res.status(400).json({ error: "Movie title and video (R2 upload or MP4 URL) are required." });
    }
    await db.from("movies").upsert(row, { onConflict: "id" });

    if (b.notifyGroup !== false) {
      await notifyTelegramGroup(
        `${isNew ? "🎬 <b>New Movie Added on VEXION!</b>" : "✏️ <b>Movie Updated</b>"}\n\n<b>${escHtml(
          row.title
        )}</b>\n🏷️ ${escHtml(row.category)}${row.duration ? ` • ⏱️ ${escHtml(row.duration)}` : ""}\n📝 ${escHtml(
          row.description.slice(0, 260)
        )}`,
        { photoUrl: row.poster_url, req }
      );
    }
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-movie", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("movies").delete().eq("id", clean(req.body.id, 80));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Telegram Setup & Broadcast
app.post("/api/admin/telegram/setup", guardAdmin, async (req, res) => {
  try {
    const env = getTelegramEnv();
    if (!env.token) return res.status(400).json({ error: "TELEGRAM_BOT_TOKEN is missing." });
    const proto = req.headers["x-forwarded-proto"] || "https";
    const webhookUrl = clean(req.body.webhookUrl, 400) || `${proto}://${req.headers.host}/api/telegram/webhook`;
    await tgApi("setWebhook", { url: webhookUrl, allowed_updates: ["message", "callback_query"] });
    await tgApi("setMyCommands", {
      commands: [
        { command: "help", description: "Show VEXION admin commands" },
        { command: "gencode", description: "Generate access code (/gencode 7)" },
        { command: "movies", description: "List movies" },
        { command: "stats", description: "Live stats & sales" },
        { command: "broadcast", description: "Send alert to Telegram group" },
        { command: "myid", description: "Get your Telegram ID" },
      ],
    });
    res.json({ ok: true, webhookUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/test", guardAdmin, async (req, res) => {
  try {
    const ok = await notifyTelegramGroup("✅ <b>VEXION Stream Bot Connected!</b>", { req });
    if (!ok) return res.status(400).json({ error: "Check TELEGRAM_BOT_TOKEN & TELEGRAM_GROUP_ID." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/broadcast", guardAdmin, async (req, res) => {
  try {
    const message = clean(req.body.message, 3500);
    let photoUrl = clean(req.body.imageUrl, 1200);
    if (req.body.image) {
      const { buffer, mime, ext } = parseBase64Image(req.body.image);
      photoUrl = (await uploadBufferToR2(buffer, { folder: "posters", ext, contentType: mime, prefix: "bc" })).url;
    }
    const ok = await notifyTelegramGroup(`📢 <b>VEXION Update</b>\n\n${escHtml(message)}`, { photoUrl, req });
    if (!ok) return res.status(400).json({ error: "Failed to post to group." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// TELEGRAM WEBHOOK
// ============================================================================
app.post("/api/telegram/webhook", async (req, res) => {
  try {
    const db = requireDb();
    const update = req.body || {};

    if (update.callback_query) {
      const cq = update.callback_query;
      if (!isTelegramAdmin(cq.from?.id)) {
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "⛔ Admin only", show_alert: true }).catch(() => {});
        return res.json({ ok: true });
      }
      const data = String(cq.data || "");
      if (data.startsWith("del_mov:")) {
        await db.from("movies").delete().eq("id", data.slice(8));
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Movie deleted" });
        await tgApi("sendMessage", { chat_id: cq.message?.chat?.id, text: "🗑️ Movie deleted." });
      }
      return res.json({ ok: true });
    }

    const msg = update.message;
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
      await tgApi("sendMessage", { chat_id: chatId, text: `⛔ Unauthorized. Add <code>${fromId}</code> to TELEGRAM_ADMIN_IDS.`, parse_mode: "HTML" });
      return res.json({ ok: true });
    }

    if (cmd === "/start" || cmd === "/help") {
      await tgApi("sendMessage", {
        chat_id: chatId,
        text:
          `🎬 <b>VEXION Admin Bot</b>\n\n` +
          `/gencode &lt;days&gt; — Generate instant access code\n` +
          `/addmovie Title | Category | VideoURL | PosterURL | Desc (attach poster photo to auto-upload to R2!)\n` +
          `/movies — List movies\n` +
          `/stats — Revenue, codes & movies\n` +
          `/broadcast &lt;msg&gt; — Post to Telegram group`,
        parse_mode: "HTML",
      });
    } else if (cmd === "/gencode") {
      const days = Math.max(1, money(argText || 1));
      const code = await generateUniqueAccessCode();
      await db.from("access_codes").insert({ code, valid_days: days, status: "active", source: "telegram" });
      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `🔑 <b>Access Code Generated</b>\nCode: <code>${code}</code>\nValid for: <b>${days} day(s)</b>`,
        parse_mode: "HTML",
      });
    } else if (cmd === "/addmovie") {
      const parts = argText.split("|").map((s) => s.trim());
      if (parts.length < 3) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Format: <code>/addmovie Title | Category | VideoURL | PosterURL | Desc</code>",
          parse_mode: "HTML",
        });
        return res.json({ ok: true });
      }
      let posterUrl = parts[3] || "";
      if (msg.photo?.length) {
        posterUrl = (await downloadTelegramPhotoToR2(msg.photo)).url;
      }
      const id = `mov_${Date.now()}`;
      await db.from("movies").insert({
        id,
        title: clean(parts[0], 180),
        category: clean(parts[1] || "Featured", 80),
        video_url: clean(parts[2], 1500),
        poster_url: clean(posterUrl, 1200),
        description: clean(parts[4] || "", 1200),
        active: true,
      });
      await tgApi("sendMessage", { chat_id: chatId, text: `✅ Movie added: <b>${escHtml(parts[0])}</b>`, parse_mode: "HTML" });
      await notifyTelegramGroup(`🎬 <b>New Movie Added!</b>\n<b>${escHtml(parts[0])}</b>\n🏷️ ${escHtml(parts[1])}`, { photoUrl: posterUrl, req });
    } else if (cmd === "/movies") {
      const { data: movies } = await db.from("movies").select("*").order("created_at", { ascending: false }).limit(8);
      if (!movies?.length) {
        await tgApi("sendMessage", { chat_id: chatId, text: "No movies added yet." });
      } else {
        for (const m of movies) {
          await tgApi("sendMessage", {
            chat_id: chatId,
            text: `🎬 <b>${escHtml(m.title)}</b>\n🏷️ ${escHtml(m.category)} • 👁️ ${m.views || 0} views`,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: [[{ text: "🗑️ Delete", callback_data: `del_mov:${m.id}` }]] },
          });
        }
      }
    } else if (cmd === "/stats") {
      const [{ data: codes }, { data: movies }, { data: orders }] = await Promise.all([
        db.from("access_codes").select("status"),
        db.from("movies").select("id"),
        db.from("code_orders").select("amount").eq("status", "completed"),
      ]);
      const activeC = (codes || []).filter((c) => c.status === "active").length;
      const sales = (orders || []).reduce((s, o) => s + money(o.amount), 0);
      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `📊 <b>VEXION Stats</b>\n🎬 Movies: <b>${(movies || []).length}</b>\n🔑 Active Codes: <b>${activeC}</b>\n💰 Razorpay Sales: <b>₹${sales.toLocaleString("en-IN")}</b>`,
        parse_mode: "HTML",
      });
    } else if (cmd === "/broadcast" && argText) {
      let photoUrl = "";
      if (msg.photo?.length) photoUrl = (await downloadTelegramPhotoToR2(msg.photo)).url;
      await notifyTelegramGroup(`📢 <b>VEXION Announcement</b>\n\n${escHtml(argText)}`, { photoUrl, req });
      await tgApi("sendMessage", { chat_id: chatId, text: "✅ Broadcast sent!" });
    }

    res.json({ ok: true });
  } catch (e) {
    res.status(200).json({ ok: false, error: e.message });
  }
});

app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    supabaseConfigured: !!(SUPABASE_URL && SUPABASE_SECRET_KEY),
    r2Configured: getR2Config().configured,
    razorpayConfigured: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
    telegramConfigured: !!getTelegramEnv().token,
  })
);

module.exports = app;
