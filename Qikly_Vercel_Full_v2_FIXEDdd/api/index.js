const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { createClient } = require("@supabase/supabase-js");
const { promisify } = require("util");

const app = express();
app.use(express.json({ limit: "14mb" }));

const SUPABASE_URL = String(process.env.SUPABASE_URL || "").trim();
const SUPABASE_SECRET_KEY = String(
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ""
).trim();
const SUPABASE_PUBLISHABLE_KEY = String(
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || ""
).trim();
const SUPABASE_AUTH_CALLBACK_URL = String(process.env.SUPABASE_AUTH_CALLBACK_URL || "").trim();
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID || "").trim();

const supabase =
  SUPABASE_URL && SUPABASE_SECRET_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

function requireDb() {
  if (!supabase) {
    throw new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  }
  return supabase;
}

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "placeholder",
});

const ADMIN_COOKIE = "qikly_admin";
const SESSION_COOKIE = "qikly_session";
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || "change-this-password");
const SESSION_SECRET = String(process.env.SESSION_SECRET || ADMIN_PASSWORD);
const scrypt = promisify(crypto.scrypt);

const defaults = {
  settings: {
    siteName: "Qikly Shop",
    tagline: "Smart everyday shopping • Fast delivery & instant checkout.",
    heroTitle: "Everyday Essentials, Unbeatable Prices",
    heroText:
      "Discover curated electronics, gadgets, lifestyle & home essentials with instant Razorpay wallet checkout and fast delivery.",
    marqueeText:
      "⚡ Free Express Delivery on All Orders • Instant Razorpay Checkout • Live Telegram Deal Drops •",
    about:
      "Qikly Shop is a modern mobile-first e-commerce store built for fast browsing, secure Razorpay wallet checkout, and real-time order updates.",
    terms:
      "All orders placed on Qikly Shop are subject to stock availability and payment verification. Please keep your account credentials secure.",
    privacy:
      "We collect only the account, delivery, and order information required to fulfill your purchases. All payments are processed securely by Razorpay.",
    refund:
      "For duplicate or failed Razorpay payments, contact support with your Payment ID. Approved refunds are credited to your wallet or original payment method.",
    supportEmail: "support@qikly.shop",
    referralReward: 50,
    currency: "INR",
  },
  chatbot: {
    name: "Qikly Support",
    topic:
      "Answer questions about products, prices, shopping cart, wallet top-ups, orders, delivery, referrals, and general store support.",
    intro:
      "Hi! Main Qikly Support hoon. Products, offers, wallet, orders ya delivery ke baare mein kuch bhi pooch sakte ho.",
    prompt:
      "Be warm, concise, helpful and factual. Reply in Hindi/Hinglish unless the user writes in another language. Never fabricate order statuses or wallet balances.",
  },
  telegram: {
    notifyOrders: true,
    notifyProducts: true,
    notifySignups: true,
    notifyDeposits: true,
    notifySettings: true,
    groupIdOverride: "",
  },
};

const defaultProducts = [
  {
    id: "prod-anc-earbuds",
    title: "Pro ANC Wireless Earbuds (40H Playtime)",
    category: "Electronics",
    badge: "BESTSELLER",
    amount: 1299,
    mrp: 2999,
    stock: 30,
    deliveryText: "Free Express Delivery",
    imageUrl:
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80",
    description:
      "Active noise cancellation, deep bass drivers, low-latency mode, and Type-C fast charging case.",
    active: true,
    sortOrder: 1,
  },
  {
    id: "prod-smartwatch-amoled",
    title: "AMOLED Bluetooth Calling Smart Watch",
    category: "Electronics",
    badge: "55% OFF",
    amount: 1899,
    mrp: 4299,
    stock: 22,
    deliveryText: "Free Express Delivery",
    imageUrl:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
    description:
      "Always-on AMOLED display, crystal-clear Bluetooth calling, 100+ sports modes, and 7-day battery.",
    active: true,
    sortOrder: 2,
  },
  {
    id: "prod-desk-lamp",
    title: "Minimalist Warm LED Desk & Ambient Lamp",
    category: "Home",
    badge: "TRENDING",
    amount: 699,
    mrp: 1499,
    stock: 45,
    deliveryText: "Dispatch in 24 Hours",
    imageUrl:
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80",
    description:
      "Touch dimmer with 3 color temperatures, rechargeable battery, and sleek matte finish for desks & bedrooms.",
    active: true,
    sortOrder: 3,
  },
  {
    id: "prod-backpack-urban",
    title: "Water-Resistant Urban Laptop Backpack",
    category: "Fashion",
    badge: "NEW ARRIVAL",
    amount: 999,
    mrp: 2199,
    stock: 35,
    deliveryText: "Free Express Delivery",
    imageUrl:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
    description:
      "Fits up to 16-inch laptops with padded compartments, hidden anti-theft pocket, and USB charging port.",
    active: true,
    sortOrder: 4,
  },
];

const clean = (v, max = 5000) => String(v ?? "").trim().slice(0, max);
const cleanEmail = (v) => clean(v, 180).toLowerCase();
const money = (v) => Math.round(Number(v) || 0);
const isValidMediaUrl = (v) => /^(https?:\/\/|\/api\/media\/)/i.test(String(v || "").trim());
const escHtml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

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
function createToken(prefix, id, hours, secret) {
  const exp = Date.now() + hours * 60 * 60 * 1000;
  const body = `${prefix}.${id}.${exp}`;
  return `${body}.${signValue(body, secret)}`;
}
function verifyToken(token, prefix, secret) {
  const bits = String(token || "").split(".");
  if (bits.length !== 4 || bits[0] !== prefix || Number(bits[2]) < Date.now()) return null;
  const body = bits.slice(0, 3).join(".");
  return timingSafeEqualText(signValue(body, secret), bits[3]) ? bits[1] : null;
}
function setCookie(res, name, value, maxAge) {
  res.setHeader(
    "Set-Cookie",
    `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${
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

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = await scrypt(String(password), salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}
async function verifyPassword(password, encoded) {
  const [scheme, salt, hex] = String(encoded || "").split("$");
  if (scheme !== "scrypt" || !salt || !hex) return false;
  const key = await scrypt(String(password), salt, 64);
  return timingSafeEqualText(key.toString("hex"), hex);
}

function mapProductRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: row.category || "Deals",
    badge: row.badge || "TRENDING",
    amount: money(row.amount),
    mrp: money(row.mrp),
    stock: money(row.stock),
    deliveryText: row.delivery_text || "Free Express Delivery",
    imageUrl: row.image_url,
    description: row.description || "",
    active: row.active !== false,
    sortOrder: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUserRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || "",
    address: row.address || "",
    profileImage: row.profile_image || "",
    referralCode: row.referral_code || "",
    referredBy: row.referred_by || "",
    authProvider: row.auth_provider || "email",
    active: row.active !== false,
    createdAt: row.created_at,
  };
}

function mapOrderRow(row) {
  return {
    id: row.id,
    uid: row.uid,
    productId: row.product_id,
    planTitle: row.product_title,
    productTitle: row.product_title,
    imageUrl: row.image_url || "",
    category: row.category || "Deals",
    amount: money(row.amount),
    status: row.status || "confirmed",
    createdAt: row.created_at,
  };
}

function mapTxRow(row) {
  return {
    id: row.id,
    uid: row.uid,
    type: row.type,
    amount: money(row.amount),
    status: row.status,
    title: row.title,
    description: row.description || "",
    referenceId: row.reference_id || "",
    paymentId: row.payment_id || "",
    createdAt: row.created_at,
  };
}

// ============================================================================
// SUPABASE DATA HELPERS
// ============================================================================
async function getConfigDoc(key, fallback) {
  const db = requireDb();
  const { data } = await db.from("app_config").select("value").eq("key", key).maybeSingle();
  return data?.value ? { ...fallback, ...data.value } : { ...fallback };
}

async function setConfigDoc(key, value) {
  const db = requireDb();
  const { error } = await db
    .from("app_config")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

async function getActiveProducts() {
  const db = requireDb();
  const { data, error } = await db
    .from("products")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  if (!data || !data.length) return defaultProducts;
  return data.map(mapProductRow);
}

async function getAllProducts() {
  const db = requireDb();
  const { data, error } = await db.from("products").select("*").order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map(mapProductRow);
}

async function ensureWallet(uid) {
  const db = requireDb();
  const { data } = await db.from("wallets").select("*").eq("uid", uid).maybeSingle();
  if (data) return data;
  const fresh = { uid, balance: 0, deposit_balance: 0, bonus_balance: 0, updated_at: new Date().toISOString() };
  await db.from("wallets").upsert(fresh, { onConflict: "uid" });
  return fresh;
}

async function getWalletBalance(uid) {
  const w = await ensureWallet(uid);
  return money(w.balance);
}

async function createUniqueReferralCode() {
  const db = requireDb();
  for (let i = 0; i < 6; i++) {
    const code = `QIKLY${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const { data } = await db.from("users").select("id").eq("referral_code", code).maybeSingle();
    if (!data) return code;
  }
  return `QIKLY${Date.now().toString(36).toUpperCase()}`;
}

async function currentUser(req) {
  const uid = verifyToken(parseCookies(req)[SESSION_COOKIE], "user", SESSION_SECRET);
  if (!uid) return null;
  const db = requireDb();
  const { data } = await db.from("users").select("*").eq("id", uid).maybeSingle();
  if (!data || data.active === false) return null;
  return mapUserRow(data);
}

const guardAdmin = (req, res, next) =>
  isAdmin(req) ? next() : res.status(401).json({ error: "Admin login required." });

async function guardUser(req, res, next) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: "Login required." });
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

// ============================================================================
// CLOUDFLARE R2 STORAGE (Pure Node AWS SigV4 + /api/media/* proxy)
// ============================================================================
function getR2Config() {
  const accountId = clean(process.env.R2_ACCOUNT_ID, 120);
  const accessKeyId = clean(process.env.R2_ACCESS_KEY_ID, 180);
  const secretAccessKey = clean(process.env.R2_SECRET_ACCESS_KEY, 240);
  const bucket = clean(process.env.R2_BUCKET, 120);
  const publicUrl = clean(process.env.R2_PUBLIC_URL, 400).replace(/\/+$/, "");
  const configured = !!(accountId && accessKeyId && secretAccessKey && bucket);
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl, configured };
}

function sha256Hex(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}
function hmacSha256(key, data) {
  return crypto.createHmac("sha256", key).update(data).digest();
}
function encodeR2Key(key) {
  return String(key || "")
    .split("/")
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

async function r2SignedFetch(method, key, bodyBuffer = null, contentType = "") {
  const cfg = getR2Config();
  if (!cfg.configured) {
    throw new Error(
      "Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET."
    );
  }
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const encodedKey = encodeR2Key(key);
  const canonicalUri = `/${encodeURIComponent(cfg.bucket)}/${encodedKey}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const payload = bodyBuffer ? Buffer.from(bodyBuffer) : Buffer.alloc(0);
  const payloadHash = sha256Hex(payload);

  const headersToSign = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headersToSign["content-type"] = contentType;

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");

  const canonicalRequest = [method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const fetchHeaders = {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: authorization,
  };
  if (contentType) fetchHeaders["content-type"] = contentType;

  return fetch(`https://${host}${canonicalUri}`, {
    method,
    headers: fetchHeaders,
    body: method === "PUT" ? payload : undefined,
  });
}

function parseBase64Image(raw) {
  const str = String(raw || "").trim();
  if (!str) throw new Error("Please select an image first.");
  let mime = "image/jpeg";
  let b64 = str;
  const match = str.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (match) {
    mime = match[1].toLowerCase();
    b64 = match[2];
  } else if (str.includes(",")) {
    b64 = str.split(",").slice(1).join(",");
  }
  const buffer = Buffer.from(b64.replace(/\s/g, ""), "base64");
  if (!buffer.length) throw new Error("Invalid image data.");
  if (buffer.length > 9 * 1024 * 1024) throw new Error("Image must be under 9 MB.");
  const extMap = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  };
  return { buffer, mime, ext: extMap[mime] || "jpg" };
}

async function uploadBufferToR2(buffer, { folder = "products", ext = "jpg", contentType = "image/jpeg", prefix = "img" } = {}) {
  const cfg = getR2Config();
  const safeFolder = String(folder || "uploads").replace(/[^a-z0-9_-]/gi, "");
  const safePrefix = String(prefix || "img").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "img";
  const safeExt = String(ext || "jpg").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "jpg";
  const key = `${safeFolder}/${safePrefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${safeExt}`;

  const resp = await r2SignedFetch("PUT", key, buffer, contentType);
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Cloudflare R2 upload failed (${resp.status}): ${errText.slice(0, 180)}`);
  }
  const url = cfg.publicUrl ? `${cfg.publicUrl}/${key}` : `/api/media/${key}`;
  return { key, url };
}

app.get(/^\/api\/media\/(.+)$/, async (req, res) => {
  try {
    const key = decodeURIComponent(req.params[0] || "").replace(/^\/+/, "");
    if (!key || key.includes("..")) return res.status(400).send("Invalid media key");
    const resp = await r2SignedFetch("GET", key);
    if (!resp.ok) return res.status(resp.status === 404 ? 404 : 502).send("Media not found");
    const contentType = resp.headers.get("content-type") || "image/jpeg";
    const buf = Buffer.from(await resp.arrayBuffer());
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(buf);
  } catch (e) {
    res.status(500).send(e.message || "Unable to fetch media");
  }
});

// ============================================================================
// TELEGRAM BOT ENGINE (Admin Control + Live Group Broadcasts)
// ============================================================================
function getTelegramEnv() {
  const token = clean(process.env.TELEGRAM_BOT_TOKEN, 240);
  const groupId = clean(process.env.TELEGRAM_GROUP_ID, 80);
  const webhookSecret = clean(process.env.TELEGRAM_WEBHOOK_SECRET, 160);
  const siteUrl = clean(process.env.SITE_URL, 300).replace(/\/+$/, "");
  const adminIds = String(process.env.TELEGRAM_ADMIN_IDS || "")
    .split(/[,\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  return { token, groupId, webhookSecret, siteUrl, adminIds };
}

function isTelegramAdmin(userId) {
  const { adminIds } = getTelegramEnv();
  return adminIds.length > 0 && adminIds.includes(String(userId));
}

async function tgApi(method, payload = {}) {
  const { token } = getTelegramEnv();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) throw new Error(d.description || `Telegram API error (${r.status})`);
  return d.result;
}

function resolvePublicImageUrl(url, req = null) {
  const u = clean(url, 1500);
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const { siteUrl } = getTelegramEnv();
  if (siteUrl && u.startsWith("/")) return `${siteUrl}${u}`;
  if (req?.headers?.host && u.startsWith("/")) {
    const proto = req.headers["x-forwarded-proto"] || "https";
    return `${proto}://${req.headers.host}${u}`;
  }
  return "";
}

async function notifyTelegramGroup(eventKey, htmlText, opts = {}) {
  try {
    const env = getTelegramEnv();
    if (!env.token) return false;
    const tgSettings = await getConfigDoc("telegram", defaults.telegram);
    const targetChatId = clean(tgSettings.groupIdOverride, 80) || env.groupId;
    if (!targetChatId) return false;
    if (eventKey && eventKey !== "broadcast" && tgSettings[eventKey] === false) return false;

    const photoUrl = resolvePublicImageUrl(opts.photoUrl, opts.req);
    if (photoUrl) {
      try {
        await tgApi("sendPhoto", {
          chat_id: targetChatId,
          photo: photoUrl,
          caption: htmlText.slice(0, 1020),
          parse_mode: "HTML",
          ...(opts.replyMarkup ? { reply_markup: opts.replyMarkup } : {}),
        });
        return true;
      } catch {
        // Fallback to text message
      }
    }
    await tgApi("sendMessage", {
      chat_id: targetChatId,
      text: htmlText.slice(0, 4000),
      parse_mode: "HTML",
      ...(opts.replyMarkup ? { reply_markup: opts.replyMarkup } : {}),
    });
    return true;
  } catch {
    return false;
  }
}

async function downloadTelegramPhotoToR2(photos) {
  const { token } = getTelegramEnv();
  if (!token || !Array.isArray(photos) || !photos.length) return null;
  const best = photos[photos.length - 1];
  const fileInfo = await tgApi("getFile", { file_id: best.file_id });
  if (!fileInfo?.file_path) throw new Error("Could not fetch file path from Telegram.");
  const fileResp = await fetch(`https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`);
  if (!fileResp.ok) throw new Error("Failed to download photo from Telegram.");
  const buf = Buffer.from(await fileResp.arrayBuffer());
  const ext = (fileInfo.file_path.split(".").pop() || "jpg").toLowerCase();
  const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  return uploadBufferToR2(buf, { folder: "products", ext, contentType: mime, prefix: "tg" });
}

async function geminiGenerate(contents, systemInstruction) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini API is not configured on the server.");
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const body = {
    contents,
    systemInstruction: { parts: [{ text: systemInstruction }] },
    generationConfig: { temperature: 0.4, maxOutputTokens: 550 },
  };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(key)}`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || `Gemini API error (${r.status})`);
  return (
    d.candidates?.[0]?.content?.parts
      ?.map((x) => x.text || "")
      .join("")
      .trim() || "Main abhi jawab generate nahi kar pa raha hoon."
  );
}

// ============================================================================
// PUBLIC ROUTES
// ============================================================================
app.get("/api/public/config", (req, res) =>
  res.json({
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
    googleClientId: GOOGLE_CLIENT_ID,
    supabaseUrl: SUPABASE_URL,
    supabasePublishableKey: SUPABASE_PUBLISHABLE_KEY,
    supabaseAuthCallbackUrl: SUPABASE_AUTH_CALLBACK_URL,
    r2Configured: getR2Config().configured,
    telegramConfigured: !!getTelegramEnv().token,
  })
);

app.get("/api/public/data", async (req, res) => {
  try {
    const [settings, chatbot, products] = await Promise.all([
      getConfigDoc("settings", defaults.settings),
      getConfigDoc("chatbot", defaults.chatbot),
      getActiveProducts(),
    ]);
    res.json({
      settings,
      products,
      chatbot: {
        name: clean(chatbot.name, 80) || defaults.chatbot.name,
        intro: clean(chatbot.intro, 700) || defaults.chatbot.intro,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load store data." });
  }
});

// ============================================================================
// AUTHENTICATION (Email/Password + Google Sign-In via GIS or Supabase OAuth)
// ============================================================================
app.post("/api/auth/signup", async (req, res) => {
  try {
    const db = requireDb();
    const name = clean(req.body.name, 100);
    const email = cleanEmail(req.body.email);
    const password = String(req.body.password || "");
    const referralCode = clean(req.body.referralCode, 40).toUpperCase();
    if (name.length < 2) return res.status(400).json({ error: "Name is required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ error: "Enter a valid email." });
    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters." });

    const { data: existing } = await db.from("users").select("id").eq("email", email).maybeSingle();
    if (existing) return res.status(409).json({ error: "An account with this email already exists." });

    let referrer = null;
    if (referralCode) {
      const { data: refUser } = await db
        .from("users")
        .select("id, name")
        .eq("referral_code", referralCode)
        .maybeSingle();
      if (refUser) referrer = refUser;
    }

    const uid = `usr_${crypto.randomBytes(8).toString("hex")}`;
    const newReferralCode = await createUniqueReferralCode();
    const passwordHash = await hashPassword(password);

    const { error: uErr } = await db.from("users").insert({
      id: uid,
      name,
      email,
      password_hash: passwordHash,
      auth_provider: "email",
      referral_code: newReferralCode,
      referred_by: referrer?.id || "",
      active: true,
    });
    if (uErr) throw new Error(uErr.message);

    await ensureWallet(uid);
    if (referrer) {
      await db.from("referrals").insert({
        id: `ref_${uid}`,
        referrer_uid: referrer.id,
        referred_uid: uid,
        referral_code: referralCode,
        status: "joined",
      });
    }

    setCookie(res, SESSION_COOKIE, createToken("user", uid, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    await notifyTelegramGroup(
      "notifySignups",
      `🆕 <b>New Customer Signup</b>\n👤 Name: ${escHtml(name)}\n📧 Email: ${escHtml(email)}${
        referrer ? `\n🎁 Referred by: ${escHtml(referrer.name || referralCode)}` : ""
      }`,
      { req }
    );
    res.json({ ok: true, user: { id: uid, name, email, referralCode: newReferralCode }, balance: 0 });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to create account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const db = requireDb();
    const email = cleanEmail(req.body.email);
    const password = String(req.body.password || "");
    const { data: user } = await db.from("users").select("*").eq("email", email).maybeSingle();
    if (!user || !user.password_hash || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    if (user.active === false) return res.status(403).json({ error: "This account is disabled." });
    setCookie(res, SESSION_COOKIE, createToken("user", user.id, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    res.json({ ok: true, user: mapUserRow(user), balance: await getWalletBalance(user.id) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Login failed." });
  }
});

// Login / Signup with Google (Supports Google Identity Services ID Token AND Supabase OAuth Access Token)
app.post("/api/auth/google", async (req, res) => {
  try {
    const db = requireDb();
    const credential = clean(req.body.credential, 4000);
    const accessToken = clean(req.body.accessToken, 4000);
    const referralCode = clean(req.body.referralCode, 40).toUpperCase();

    let email = "";
    let name = "";
    let picture = "";
    let googleSub = "";

    if (credential) {
      const r = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
      );
      const info = await r.json().catch(() => ({}));
      if (!r.ok || !info.email) {
        return res.status(401).json({ error: "Invalid Google sign-in token." });
      }
      if (GOOGLE_CLIENT_ID && info.aud !== GOOGLE_CLIENT_ID) {
        return res.status(401).json({ error: "Google token audience mismatch." });
      }
      email = cleanEmail(info.email);
      name = clean(info.name || email.split("@")[0], 100);
      picture = clean(info.picture || "", 1200);
      googleSub = clean(info.sub || "", 120);
    } else if (accessToken && SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const info = await r.json().catch(() => ({}));
      if (!r.ok || !info.email) {
        return res.status(401).json({ error: "Invalid Supabase Google session." });
      }
      email = cleanEmail(info.email);
      name = clean(
        info.user_metadata?.full_name || info.user_metadata?.name || email.split("@")[0],
        100
      );
      picture = clean(info.user_metadata?.avatar_url || info.user_metadata?.picture || "", 1200);
      googleSub = clean(info.id || "", 120);
    } else {
      return res.status(400).json({ error: "Google credential is required." });
    }

    const { data: existing } = await db.from("users").select("*").eq("email", email).maybeSingle();
    let userRow = existing;
    let isNewUser = false;

    if (!userRow) {
      isNewUser = true;
      let referrer = null;
      if (referralCode) {
        const { data: refUser } = await db
          .from("users")
          .select("id, name")
          .eq("referral_code", referralCode)
          .maybeSingle();
        if (refUser) referrer = refUser;
      }
      const uid = `usr_${crypto.randomBytes(8).toString("hex")}`;
      const newReferralCode = await createUniqueReferralCode();
      const { data: inserted, error: iErr } = await db
        .from("users")
        .insert({
          id: uid,
          name,
          email,
          google_sub: googleSub,
          auth_provider: "google",
          profile_image: picture,
          referral_code: newReferralCode,
          referred_by: referrer?.id || "",
          active: true,
        })
        .select("*")
        .single();
      if (iErr) throw new Error(iErr.message);
      userRow = inserted;
      await ensureWallet(uid);
      if (referrer) {
        await db.from("referrals").insert({
          id: `ref_${uid}`,
          referrer_uid: referrer.id,
          referred_uid: uid,
          referral_code: referralCode,
          status: "joined",
        });
      }
      await notifyTelegramGroup(
        "notifySignups",
        `🆕 <b>New Google Signup</b>\n👤 Name: ${escHtml(name)}\n📧 Email: ${escHtml(email)}`,
        { req }
      );
    } else {
      if (userRow.active === false) return res.status(403).json({ error: "This account is disabled." });
      if (!userRow.profile_image && picture) {
        await db
          .from("users")
          .update({ profile_image: picture, google_sub: googleSub || userRow.google_sub })
          .eq("id", userRow.id);
        userRow.profile_image = picture;
      }
    }

    setCookie(res, SESSION_COOKIE, createToken("user", userRow.id, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    res.json({
      ok: true,
      isNewUser,
      user: mapUserRow(userRow),
      balance: await getWalletBalance(userRow.id),
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Google sign-in failed." });
  }
});

app.post("/api/auth/logout", (req, res) => {
  clearCookie(res, SESSION_COOKIE);
  res.json({ ok: true });
});

app.get("/api/auth/me", async (req, res) => {
  try {
    const u = await currentUser(req);
    if (!u) return res.json({ authenticated: false });
    res.json({ authenticated: true, user: u, balance: await getWalletBalance(u.id) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// USER PROFILE, WALLET, ORDERS & REFERRALS (No User Payouts)
// ============================================================================
app.get("/api/user/dashboard", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const [wallet, ordersRes, txRes, refRes] = await Promise.all([
      ensureWallet(req.user.id),
      db.from("orders").select("*").eq("uid", req.user.id).order("created_at", { ascending: false }).limit(100),
      db.from("transactions").select("*").eq("uid", req.user.id).order("created_at", { ascending: false }).limit(200),
      db.from("referrals").select("*").eq("referrer_uid", req.user.id).order("created_at", { ascending: false }),
    ]);

    res.json({
      user: req.user,
      wallet: money(wallet.balance),
      walletBreakdown: {
        total: money(wallet.balance),
        deposit: money(wallet.deposit_balance),
        bonus: money(wallet.bonus_balance),
      },
      orders: (ordersRes.data || []).map(mapOrderRow),
      transactions: (txRes.data || []).map(mapTxRow),
      referralCount: (refRes.data || []).length,
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load account." });
  }
});

app.post("/api/user/profile", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const name = clean(req.body.name, 100);
    const phone = clean(req.body.phone, 30);
    const address = clean(req.body.address, 400);
    if (name.length < 2) return res.status(400).json({ error: "Name is required." });
    const { data, error } = await db
      .from("users")
      .update({ name, phone, address, updated_at: new Date().toISOString() })
      .eq("id", req.user.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    res.json({ ok: true, user: mapUserRow(data) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to save profile." });
  }
});

app.post("/api/user/profile-image", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const uploaded = await uploadBufferToR2(buffer, {
      folder: "avatars",
      ext,
      contentType: mime,
      prefix: `u_${req.user.id.slice(0, 12)}`,
    });
    await db
      .from("users")
      .update({ profile_image: uploaded.url, updated_at: new Date().toISOString() })
      .eq("id", req.user.id);
    res.json({ ok: true, profileImage: uploaded.url, key: uploaded.key });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to upload profile photo to R2." });
  }
});

app.get("/api/user/transactions", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data, error } = await db
      .from("transactions")
      .select("*")
      .eq("uid", req.user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    res.json({ transactions: (data || []).map(mapTxRow) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/user/referrals", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const [settings, refRes] = await Promise.all([
      getConfigDoc("settings", defaults.settings),
      db.from("referrals").select("*").eq("referrer_uid", req.user.id).order("created_at", { ascending: false }),
    ]);
    const rows = refRes.data || [];
    const referredIds = rows.map((r) => r.referred_uid).filter(Boolean);
    let userMap = {};
    if (referredIds.length) {
      const { data: uRows } = await db.from("users").select("id, name, email").in("id", referredIds);
      (uRows || []).forEach((u) => {
        userMap[u.id] = u;
      });
    }
    const users = rows.map((r) => ({
      id: r.id,
      status: r.status || "joined",
      createdAt: r.created_at,
      name: userMap[r.referred_uid]?.name || "Member",
      email: userMap[r.referred_uid]?.email || "",
    }));
    res.json({
      code: req.user.referralCode || "",
      count: users.length,
      rewardAmount: Math.max(0, money(settings.referralReward)),
      users,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Razorpay Wallet Top-up
app.post("/api/wallet/create-order", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const amount = money(req.body.amount);
    if (amount < 1 || amount > 10000000) {
      return res.status(400).json({ error: "Enter a valid amount between ₹1 and ₹1,00,00,000." });
    }
    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: `qikly_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      notes: { uid: req.user.id },
    });
    await db.from("transactions").insert({
      id: order.id,
      uid: req.user.id,
      type: "deposit",
      amount,
      status: "created",
      title: "Wallet top-up",
      description: "Razorpay wallet deposit",
      reference_id: order.id,
    });
    res.json({ ok: true, orderId: order.id, amount: order.amount, currency: order.currency });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to create payment order." });
  }
});

app.post("/api/wallet/verify-payment", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Incomplete Razorpay response." });
    }
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (!timingSafeEqualText(expected, razorpay_signature)) {
      return res.status(400).json({ error: "Payment signature verification failed." });
    }

    const { data: tx } = await db.from("transactions").select("*").eq("id", razorpay_order_id).maybeSingle();
    if (!tx || tx.uid !== req.user.id || tx.type !== "deposit") {
      return res.status(404).json({ error: "Deposit order not found." });
    }
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.status !== "captured" || payment.order_id !== razorpay_order_id) {
      return res.status(400).json({ error: "Payment is not captured." });
    }
    if (money(payment.amount) !== money(tx.amount) * 100) {
      return res.status(400).json({ error: "Payment amount mismatch." });
    }

    if (tx.status !== "completed") {
      const w = await ensureWallet(req.user.id);
      const nextBal = money(w.balance) + money(tx.amount);
      const nextDep = money(w.deposit_balance) + money(tx.amount);
      await db
        .from("wallets")
        .update({ balance: nextBal, deposit_balance: nextDep, updated_at: new Date().toISOString() })
        .eq("uid", req.user.id);
      await db
        .from("transactions")
        .update({ status: "completed", payment_id: razorpay_payment_id })
        .eq("id", razorpay_order_id);

      await notifyTelegramGroup(
        "notifyDeposits",
        `💳 <b>Wallet Top-up Received</b>\n👤 Customer: ${escHtml(req.user.name || req.user.email)}\n💰 Amount: <b>₹${money(
          tx.amount
        ).toLocaleString("en-IN")}</b>\n🧾 Payment ID: <code>${escHtml(razorpay_payment_id)}</code>`,
        { req }
      );
    }

    res.json({ ok: true, balance: await getWalletBalance(req.user.id) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Payment verification failed." });
  }
});

// Product Order Checkout
app.post("/api/orders/buy", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const productId = clean(req.body.productId || req.body.planId, 80);
    const products = await getActiveProducts();
    const product = products.find((p) => p.id === productId);
    if (!product) return res.status(404).json({ error: "Product not found." });

    const amount = money(product.amount);
    if (amount <= 0) return res.status(400).json({ error: "Invalid product price." });

    const w = await ensureWallet(req.user.id);
    const bal = money(w.balance);
    if (bal < amount) {
      return res
        .status(400)
        .json({ error: `Insufficient balance. Add ₹${money(amount - bal).toLocaleString("en-IN")} more.` });
    }

    let need = amount;
    let dep = money(w.deposit_balance);
    let bonus = money(w.bonus_balance);
    const takeDep = Math.min(dep, need);
    dep -= takeDep;
    need -= takeDep;
    const takeBonus = Math.min(bonus, need);
    bonus -= takeBonus;
    need -= takeBonus;

    const orderId = `ord_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    await db
      .from("wallets")
      .update({
        balance: bal - amount,
        deposit_balance: dep,
        bonus_balance: bonus,
        updated_at: new Date().toISOString(),
      })
      .eq("uid", req.user.id);

    await db.from("orders").insert({
      id: orderId,
      uid: req.user.id,
      product_id: product.id,
      product_title: product.title,
      image_url: product.imageUrl || "",
      category: product.category || "Deals",
      amount,
      status: "confirmed",
    });

    await db.from("transactions").insert({
      id: `tx_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      uid: req.user.id,
      type: "order",
      amount: -amount,
      status: "completed",
      title: `Order: ${product.title}`,
      description: `Order ID ${orderId}`,
      reference_id: orderId,
    });

    // One-time referral bonus on first order
    const { data: refRow } = await db
      .from("referrals")
      .select("*")
      .eq("referred_uid", req.user.id)
      .eq("reward_paid", false)
      .maybeSingle();

    if (refRow && refRow.referrer_uid) {
      const settings = await getConfigDoc("settings", defaults.settings);
      const reward = Math.max(0, money(settings.referralReward));
      if (reward > 0) {
        const rw = await ensureWallet(refRow.referrer_uid);
        await db
          .from("wallets")
          .update({
            balance: money(rw.balance) + reward,
            bonus_balance: money(rw.bonus_balance) + reward,
            updated_at: new Date().toISOString(),
          })
          .eq("uid", refRow.referrer_uid);
        await db.from("transactions").insert({
          id: `tx_ref_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
          uid: refRow.referrer_uid,
          type: "referral_bonus",
          amount: reward,
          status: "completed",
          title: "Referral order bonus",
          description: `Bonus for ${req.user.name || "a friend"}'s first order`,
          reference_id: orderId,
        });
      }
      await db
        .from("referrals")
        .update({
          reward_paid: true,
          reward_amount: reward,
          status: reward > 0 ? "rewarded" : "qualified",
          reward_paid_at: new Date().toISOString(),
        })
        .eq("id", refRow.id);
    }

    await notifyTelegramGroup(
      "notifyOrders",
      `🛍️ <b>New Store Order!</b>\n📦 Product: <b>${escHtml(product.title)}</b>\n💰 Amount: <b>₹${amount.toLocaleString(
        "en-IN"
      )}</b>\n👤 Customer: ${escHtml(req.user.name || "Customer")} (${escHtml(req.user.email)})\n🆔 Order ID: <code>${orderId}</code>`,
      { photoUrl: product.imageUrl, req }
    );

    res.json({ ok: true, orderId, balance: bal - amount });
  } catch (e) {
    res.status(400).json({ error: e.message || "Unable to complete order." });
  }
});

// Support Chatbot
app.post("/api/chatbot", async (req, res) => {
  try {
    const [chatbot, settings, products] = await Promise.all([
      getConfigDoc("chatbot", defaults.chatbot),
      getConfigDoc("settings", defaults.settings),
      getActiveProducts(),
    ]);
    const message = clean(req.body.message, 1200);
    if (!message) return res.status(400).json({ error: "Message is required." });
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-8) : [];
    const contents = [];
    history.forEach((item) => {
      if (item?.role === "user" || item?.role === "model") {
        contents.push({ role: item.role, parts: [{ text: clean(item.text, 1200) }] });
      }
    });
    contents.push({ role: "user", parts: [{ text: message }] });
    const productContext = products
      .map((p) => `${p.title} (${p.category}): ₹${money(p.amount)}`)
      .join(" | ");
    const system = `You are ${clean(chatbot.name, 80) || defaults.chatbot.name}, the support assistant for ${clean(
      settings.siteName,
      120
    )}.\nTopic: ${clean(chatbot.topic, 1800)}\nInstructions: ${clean(
      chatbot.prompt,
      1800
    )}\nProducts: ${productContext}\nKeep replies concise, warm, and accurate.`;
    res.json({
      ok: true,
      name: clean(chatbot.name, 80) || defaults.chatbot.name,
      answer: await geminiGenerate(contents, system),
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Support assistant is unavailable right now." });
  }
});

// ============================================================================
// ADMIN AUTH & DATA
// ============================================================================
app.post("/api/admin/login", (req, res) => {
  const password = String(req.body.password || "");
  if (!timingSafeEqualText(password, ADMIN_PASSWORD)) {
    return res.status(401).json({ error: "Wrong password." });
  }
  setCookie(res, ADMIN_COOKIE, createToken("admin", "panel", 12, ADMIN_PASSWORD), 12 * 60 * 60);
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
    const [settings, chatbot, telegramSettings, products, usersRes, walletsRes, ordersRes, txRes] =
      await Promise.all([
        getConfigDoc("settings", defaults.settings),
        getConfigDoc("chatbot", defaults.chatbot),
        getConfigDoc("telegram", defaults.telegram),
        getAllProducts(),
        db.from("users").select("*").order("created_at", { ascending: false }),
        db.from("wallets").select("*"),
        db.from("orders").select("*").order("created_at", { ascending: false }).limit(200),
        db.from("transactions").select("*").order("created_at", { ascending: false }).limit(300),
      ]);

    const walletMap = {};
    (walletsRes.data || []).forEach((w) => {
      walletMap[w.uid] = money(w.balance);
    });

    const users = (usersRes.data || []).map((u) => ({
      ...mapUserRow(u),
      balance: walletMap[u.id] || 0,
    }));
    const orders = (ordersRes.data || []).map(mapOrderRow);
    const transactions = (txRes.data || []).map(mapTxRow);
    const paidDeposits = transactions.filter((t) => t.type === "deposit" && t.status === "completed");

    const tgEnv = getTelegramEnv();
    const r2Cfg = getR2Config();
    const activeList = products.length ? products : defaultProducts;

    res.set("Cache-Control", "no-store");
    res.json({
      settings,
      chatbot,
      telegram: {
        ...telegramSettings,
        botConfigured: !!tgEnv.token,
        groupConfigured: !!(telegramSettings.groupIdOverride || tgEnv.groupId),
        adminCount: tgEnv.adminIds.length,
        defaultGroupId: tgEnv.groupId,
      },
      r2: {
        configured: r2Cfg.configured,
        bucket: r2Cfg.bucket || "",
        hasPublicUrl: !!r2Cfg.publicUrl,
      },
      products: activeList,
      users,
      orders,
      transactions,
      stats: {
        users: users.length,
        activeProducts: activeList.filter((p) => p.active !== false).length,
        ordersCount: orders.length,
        ordersTotal: orders.reduce((s, o) => s + money(o.amount), 0),
        depositTotal: paidDeposits.reduce((s, t) => s + money(t.amount), 0),
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load admin data." });
  }
});

app.post("/api/admin/settings", guardAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const payload = {
      siteName: clean(b.siteName, 120) || defaults.settings.siteName,
      tagline: clean(b.tagline, 240),
      heroTitle: clean(b.heroTitle, 240),
      heroText: clean(b.heroText, 1800),
      marqueeText: clean(b.marqueeText, 700),
      about: clean(b.about, 6000),
      terms: clean(b.terms, 8000),
      privacy: clean(b.privacy, 8000),
      refund: clean(b.refund, 8000),
      supportEmail: cleanEmail(b.supportEmail),
      referralReward: Math.max(0, money(b.referralReward)),
      currency: "INR",
    };
    await setConfigDoc("settings", payload);
    await notifyTelegramGroup(
      "notifySettings",
      `⚙️ <b>Store Settings Updated</b>\n🏪 Store: ${escHtml(payload.siteName)}\n📣 Banner: ${escHtml(
        payload.heroTitle
      )}`,
      { req }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/chatbot", guardAdmin, async (req, res) => {
  try {
    await setConfigDoc("chatbot", {
      name: clean(req.body.name, 80) || defaults.chatbot.name,
      intro: clean(req.body.intro, 800),
      topic: clean(req.body.topic, 2500),
      prompt: clean(req.body.prompt, 2500),
    });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/upload-image", guardAdmin, async (req, res) => {
  try {
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const folder = clean(req.body?.folder, 40) || "products";
    const prefix = clean(req.body?.name, 40) || "prod";
    const uploaded = await uploadBufferToR2(buffer, { folder, ext, contentType: mime, prefix });
    res.json({ ok: true, imageUrl: uploaded.url, key: uploaded.key });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to upload image to Cloudflare R2." });
  }
});

app.post("/api/admin/product", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const isNew = !clean(req.body.id, 80);
    const id = clean(req.body.id, 80) || `prod_${Date.now()}`;
    const amount = money(req.body.amount);
    const mrp = Math.max(amount, money(req.body.mrp) || 0);
    const row = {
      id,
      title: clean(req.body.title, 160),
      category: clean(req.body.category, 60) || "Deals",
      badge: clean(req.body.badge, 40) || "TRENDING",
      amount,
      mrp: mrp > amount ? mrp : 0,
      stock: Math.max(0, money(req.body.stock ?? 50)),
      delivery_text: clean(req.body.deliveryText, 120) || "Free Express Delivery",
      image_url: clean(req.body.imageUrl, 1200),
      description: clean(req.body.description, 1600),
      active: req.body.active !== false,
      sort_order: Number(req.body.sortOrder) || Date.now(),
      updated_at: new Date().toISOString(),
    };
    if (!row.title || !row.amount || !isValidMediaUrl(row.image_url)) {
      return res.status(400).json({ error: "Title, price, and an uploaded R2 / HTTPS image URL are required." });
    }
    const { error } = await db.from("products").upsert(row, { onConflict: "id" });
    if (error) throw new Error(error.message);

    if (req.body.notifyGroup !== false) {
      const discountPct = row.mrp > row.amount ? Math.round(((row.mrp - row.amount) / row.mrp) * 100) : 0;
      await notifyTelegramGroup(
        "notifyProducts",
        `${isNew ? "🆕 <b>New Product Added!</b>" : "✏️ <b>Product Updated</b>"}\n\n<b>${escHtml(
          row.title
        )}</b>\n🏷️ Category: ${escHtml(row.category)}\n💰 Price: <b>₹${row.amount.toLocaleString("en-IN")}</b>${
          discountPct > 0 ? ` <s>₹${row.mrp.toLocaleString("en-IN")}</s> (${discountPct}% OFF)` : ""
        }\n📝 ${escHtml(row.description.slice(0, 260))}\n🆔 ID: <code>${escHtml(id)}</code>`,
        { photoUrl: row.image_url, req }
      );
    }
    res.json({ ok: true, id, product: mapProductRow(row) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to save product." });
  }
});

app.post("/api/admin/delete-product", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.body.id, 80);
    if (!id) return res.status(400).json({ error: "Product id required." });
    const { data: existing } = await db.from("products").select("title").eq("id", id).maybeSingle();
    const { error } = await db.from("products").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await notifyTelegramGroup(
      "notifyProducts",
      `🗑️ <b>Product Removed from Store</b>\n📦 ${escHtml(existing?.title || id)}\n🆔 ID: <code>${escHtml(id)}</code>`,
      { req }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/product/post-telegram", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.body.id, 80);
    const { data: p } = await db.from("products").select("*").eq("id", id).maybeSingle();
    if (!p) return res.status(404).json({ error: "Product not found." });
    const discountPct = p.mrp > p.amount ? Math.round(((p.mrp - p.amount) / p.mrp) * 100) : 0;
    const ok = await notifyTelegramGroup(
      "broadcast",
      `🔥 <b>HOT DEAL ALERT!</b>\n\n📦 <b>${escHtml(p.title)}</b>\n🏷️ ${escHtml(
        p.category || "Deals"
      )}\n💰 Price: <b>₹${money(p.amount).toLocaleString("en-IN")}</b>${
        discountPct > 0 ? ` <s>₹${money(p.mrp).toLocaleString("en-IN")}</s> (${discountPct}% OFF)` : ""
      }\n\n${escHtml(clean(p.description, 320))}`,
      { photoUrl: p.image_url, req }
    );
    if (!ok) return res.status(400).json({ error: "Telegram bot or group ID is not configured." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin Telegram Controls
app.post("/api/admin/telegram/settings", guardAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    await setConfigDoc("telegram", {
      notifyOrders: b.notifyOrders !== false,
      notifyProducts: b.notifyProducts !== false,
      notifySignups: b.notifySignups !== false,
      notifyDeposits: b.notifyDeposits !== false,
      notifySettings: b.notifySettings !== false,
      groupIdOverride: clean(b.groupIdOverride, 80),
    });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/setup", guardAdmin, async (req, res) => {
  try {
    const env = getTelegramEnv();
    if (!env.token) return res.status(400).json({ error: "TELEGRAM_BOT_TOKEN is missing in Vercel env." });
    const proto = req.headers["x-forwarded-proto"] || "https";
    const webhookUrl = clean(req.body.webhookUrl, 400) || `${proto}://${req.headers.host}/api/telegram/webhook`;
    const params = { url: webhookUrl, allowed_updates: ["message", "callback_query"] };
    if (env.webhookSecret) params.secret_token = env.webhookSecret;
    await tgApi("setWebhook", params);
    await tgApi("setMyCommands", {
      commands: [
        { command: "help", description: "Show all store admin commands" },
        { command: "products", description: "List & manage products" },
        { command: "stats", description: "Live store dashboard stats" },
        { command: "orders", description: "View recent customer orders" },
        { command: "broadcast", description: "Send announcement to group" },
        { command: "myid", description: "Get your Telegram User & Group ID" },
      ],
    });
    res.json({ ok: true, webhookUrl });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to configure Telegram webhook." });
  }
});

app.post("/api/admin/telegram/test", guardAdmin, async (req, res) => {
  try {
    const ok = await notifyTelegramGroup(
      "broadcast",
      `✅ <b>Qikly Shop Bot Connected!</b>\nLive store notifications & Telegram admin controls are active.`,
      { req }
    );
    if (!ok) return res.status(400).json({ error: "Failed to send test. Check TELEGRAM_BOT_TOKEN & TELEGRAM_GROUP_ID." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/broadcast", guardAdmin, async (req, res) => {
  try {
    const message = clean(req.body.message, 3500);
    if (!message) return res.status(400).json({ error: "Broadcast message is required." });
    let photoUrl = clean(req.body.imageUrl, 1200);
    if (req.body.image) {
      const { buffer, mime, ext } = parseBase64Image(req.body.image);
      const uploaded = await uploadBufferToR2(buffer, {
        folder: "broadcasts",
        ext,
        contentType: mime,
        prefix: "bc",
      });
      photoUrl = uploaded.url;
    }
    const ok = await notifyTelegramGroup("broadcast", `📢 <b>Store Announcement</b>\n\n${escHtml(message)}`, {
      photoUrl,
      req,
    });
    if (!ok) return res.status(400).json({ error: "Unable to post to Telegram group." });
    res.json({ ok: true, photoUrl });
  } catch (e) {
    res.status(500).json({ error: e.message || "Broadcast failed." });
  }
});

app.post("/api/admin/user/adjust-balance", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const uid = clean(req.body.uid, 120);
    const delta = money(req.body.amount);
    const direction = String(req.body.direction || "add") === "subtract" ? "subtract" : "add";
    if (!uid || delta <= 0) return res.status(400).json({ error: "Valid user and amount required." });
    const w = await ensureWallet(uid);
    const signed = direction === "add" ? delta : -delta;
    const nextBal = money(w.balance) + signed;
    if (nextBal < 0) return res.status(400).json({ error: "Balance cannot go below zero." });

    await db
      .from("wallets")
      .update({
        balance: nextBal,
        deposit_balance: Math.max(0, money(w.deposit_balance) + signed),
        updated_at: new Date().toISOString(),
      })
      .eq("uid", uid);

    await db.from("transactions").insert({
      id: `tx_adm_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      uid,
      type: "admin_adjustment",
      amount: signed,
      status: "completed",
      title: direction === "add" ? "Admin balance credit" : "Admin balance debit",
      description: "Manual wallet adjustment by admin",
    });

    res.json({ ok: true, balance: nextBal });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.post("/api/admin/user/toggle", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const uid = clean(req.body.uid, 120);
    const active = req.body.active !== false;
    if (!uid) return res.status(400).json({ error: "User id required." });
    await db.from("users").update({ active, updated_at: new Date().toISOString() }).eq("id", uid);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// TELEGRAM BOT WEBHOOK (Admin Commands + Photo Upload to R2 + Inline Buttons)
// ============================================================================
app.post("/api/telegram/webhook", async (req, res) => {
  try {
    const db = requireDb();
    const env = getTelegramEnv();
    if (env.webhookSecret) {
      const got = String(req.headers["x-telegram-bot-api-secret-token"] || "");
      if (!timingSafeEqualText(got, env.webhookSecret)) {
        return res.status(403).json({ error: "Invalid webhook secret." });
      }
    }
    const update = req.body || {};

    if (update.callback_query) {
      const cq = update.callback_query;
      const fromId = cq.from?.id;
      const chatId = cq.message?.chat?.id;
      const data = String(cq.data || "");

      if (!isTelegramAdmin(fromId)) {
        await tgApi("answerCallbackQuery", {
          callback_query_id: cq.id,
          text: "⛔ Admin access required.",
          show_alert: true,
        }).catch(() => {});
        return res.json({ ok: true });
      }

      if (data.startsWith("del_prod:")) {
        const pid = data.slice(9);
        const { data: existing } = await db.from("products").select("title").eq("id", pid).maybeSingle();
        await db.from("products").delete().eq("id", pid);
        const title = existing?.title || pid;
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: `Deleted ${title}` });
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `🗑️ Product deleted: <b>${escHtml(title)}</b> (<code>${escHtml(pid)}</code>)`,
          parse_mode: "HTML",
        });
        await notifyTelegramGroup("notifyProducts", `🗑️ <b>Product Removed via Bot</b>\n📦 ${escHtml(title)}`, {
          req,
        });
      } else if (data.startsWith("tog_prod:")) {
        const pid = data.slice(9);
        const { data: existing } = await db.from("products").select("title, active").eq("id", pid).maybeSingle();
        if (existing) {
          const nextActive = existing.active === false;
          await db.from("products").update({ active: nextActive }).eq("id", pid);
          await tgApi("answerCallbackQuery", {
            callback_query_id: cq.id,
            text: nextActive ? "Product Visible" : "Product Hidden",
          });
          await tgApi("sendMessage", {
            chat_id: chatId,
            text: `${nextActive ? "👁️ Visible" : "🙈 Hidden"}: <b>${escHtml(existing.title)}</b>`,
            parse_mode: "HTML",
          });
        }
      } else if (data.startsWith("post_prod:")) {
        const pid = data.slice(10);
        const { data: p } = await db.from("products").select("*").eq("id", pid).maybeSingle();
        if (p) {
          await notifyTelegramGroup(
            "broadcast",
            `🔥 <b>HOT DEAL ALERT!</b>\n\n📦 <b>${escHtml(p.title)}</b>\n💰 Price: <b>₹${money(
              p.amount
            ).toLocaleString("en-IN")}</b>\n🏷️ ${escHtml(p.category || "Deals")}\n\n${escHtml(
              clean(p.description, 320)
            )}`,
            { photoUrl: p.image_url, req }
          );
          await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Posted to group!" });
        }
      } else if (data === "cmd:stats") {
        await handleTelegramStats(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
      } else if (data === "cmd:products") {
        await handleTelegramProducts(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
      } else if (data === "cmd:orders") {
        await handleTelegramOrders(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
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
      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `🆔 <b>Telegram IDs</b>\n👤 Your User ID: <code>${fromId}</code>\n💬 This Chat/Group ID: <code>${chatId}</code>`,
        parse_mode: "HTML",
      });
      return res.json({ ok: true });
    }

    if (!isTelegramAdmin(fromId)) {
      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `⛔ Admin access required.\nAdd your User ID <code>${fromId}</code> to <code>TELEGRAM_ADMIN_IDS</code> in Vercel.`,
        parse_mode: "HTML",
      });
      return res.json({ ok: true });
    }

    if (cmd === "/start" || cmd === "/help") {
      await tgApi("sendMessage", {
        chat_id: chatId,
        text:
          `🛍️ <b>Qikly Shop — Telegram Admin Bot</b>\n\n` +
          `<b>📦 Add Product (Photo → Cloudflare R2):</b>\n` +
          `Send a photo with caption:\n<code>/addproduct Title | Price | Category | Description | MRP</code>\n\n` +
          `<b>🛠️ Manage Products:</b>\n` +
          `/products — List products with Delete / Hide / Post buttons\n` +
          `/delproduct &lt;id&gt; — Delete product\n` +
          `/editprice &lt;id&gt; &lt;price&gt; — Update product price\n` +
          `/toggleproduct &lt;id&gt; — Hide/Show product\n\n` +
          `<b>📢 Group & Site Controls:</b>\n` +
          `/broadcast &lt;msg&gt; — Post to Telegram group (supports photo!)\n` +
          `/setbanner Title | Subtitle — Update hero banner live\n` +
          `/setmarquee Text — Update top announcement ticker\n` +
          `/stats — Live store metrics\n` +
          `/orders — Recent customer orders`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📊 Store Stats", callback_data: "cmd:stats" },
              { text: "📦 Products", callback_data: "cmd:products" },
            ],
            [{ text: "🛍️ Recent Orders", callback_data: "cmd:orders" }],
          ],
        },
      });
    } else if (cmd === "/stats") {
      await handleTelegramStats(chatId);
    } else if (cmd === "/products") {
      await handleTelegramProducts(chatId);
    } else if (cmd === "/orders") {
      await handleTelegramOrders(chatId);
    } else if (cmd === "/addproduct") {
      const parts = argText.split("|").map((s) => s.trim());
      if (parts.length < 2) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "⚠️ Send a photo with caption:\n<code>/addproduct Title | Price | Category | Description | MRP</code>",
          parse_mode: "HTML",
        });
        return res.json({ ok: true });
      }
      let imageUrl = "";
      const title = parts[0];
      const amount = money(parts[1]);
      const category = parts[2] || "Deals";
      let description = "";
      let mrp = 0;

      if (msg.photo && msg.photo.length) {
        const uploaded = await downloadTelegramPhotoToR2(msg.photo);
        imageUrl = uploaded.url;
        description = parts[3] || "Curated deal on Qikly Shop.";
        mrp = money(parts[4] || 0);
      } else if (parts[3] && isValidMediaUrl(parts[3])) {
        imageUrl = parts[3];
        description = parts[4] || "Curated deal on Qikly Shop.";
        mrp = money(parts[5] || 0);
      } else {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "⚠️ Attach a product photo (auto-uploads to Cloudflare R2) OR provide an image URL as the 4th field.",
        });
        return res.json({ ok: true });
      }

      if (!title || amount <= 0) {
        await tgApi("sendMessage", { chat_id: chatId, text: "⚠️ Valid product title and price (>0) required." });
        return res.json({ ok: true });
      }

      const id = `prod_${Date.now()}`;
      const row = {
        id,
        title: clean(title, 160),
        amount,
        mrp: mrp > amount ? mrp : 0,
        category: clean(category, 60),
        badge: "NEW",
        stock: 50,
        delivery_text: "Free Express Delivery",
        image_url: imageUrl,
        description: clean(description, 1200),
        active: true,
        sort_order: Date.now(),
      };
      const { error } = await db.from("products").insert(row);
      if (error) throw new Error(error.message);

      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `✅ <b>Product Added & Image Saved to R2!</b>\n📦 ${escHtml(row.title)}\n💰 ₹${amount.toLocaleString(
          "en-IN"
        )}\n🏷️ ${escHtml(row.category)}\n🆔 <code>${id}</code>`,
        parse_mode: "HTML",
      });

      await notifyTelegramGroup(
        "notifyProducts",
        `🆕 <b>New Product Live on Store!</b>\n\n<b>${escHtml(row.title)}</b>\n🏷️ ${escHtml(
          row.category
        )}\n💰 Price: <b>₹${amount.toLocaleString("en-IN")}</b>${
          row.mrp > amount ? ` <s>₹${row.mrp.toLocaleString("en-IN")}</s>` : ""
        }\n📝 ${escHtml(row.description)}`,
        { photoUrl: imageUrl, req }
      );
    } else if (cmd === "/delproduct") {
      const id = clean(argText, 80);
      if (!id) {
        await tgApi("sendMessage", { chat_id: chatId, text: "Usage: <code>/delproduct product_id</code>", parse_mode: "HTML" });
      } else {
        const { data: existing } = await db.from("products").select("title").eq("id", id).maybeSingle();
        await db.from("products").delete().eq("id", id);
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `🗑️ Deleted product: <b>${escHtml(existing?.title || id)}</b>`,
          parse_mode: "HTML",
        });
        await notifyTelegramGroup("notifyProducts", `🗑️ <b>Product Deleted</b>\n📦 ${escHtml(existing?.title || id)}`, {
          req,
        });
      }
    } else if (cmd === "/editprice") {
      const [id, newPriceRaw] = argText.split(/\s+/);
      const newPrice = money(newPriceRaw);
      if (!id || newPrice <= 0) {
        await tgApi("sendMessage", { chat_id: chatId, text: "Usage: <code>/editprice product_id 999</code>", parse_mode: "HTML" });
      } else {
        const { data: existing } = await db.from("products").select("*").eq("id", id).maybeSingle();
        if (!existing) {
          await tgApi("sendMessage", { chat_id: chatId, text: "❌ Product not found." });
        } else {
          await db.from("products").update({ amount: newPrice, updated_at: new Date().toISOString() }).eq("id", id);
          await tgApi("sendMessage", {
            chat_id: chatId,
            text: `✅ Updated price for <b>${escHtml(existing.title)}</b> to <b>₹${newPrice.toLocaleString("en-IN")}</b>`,
            parse_mode: "HTML",
          });
          await notifyTelegramGroup(
            "notifyProducts",
            `💥 <b>Price Update!</b>\n📦 <b>${escHtml(existing.title)}</b>\n💰 New Price: <b>₹${newPrice.toLocaleString(
              "en-IN"
            )}</b>`,
            { photoUrl: existing.image_url, req }
          );
        }
      }
    } else if (cmd === "/toggleproduct") {
      const id = clean(argText, 80);
      const { data: existing } = await db.from("products").select("title, active").eq("id", id).maybeSingle();
      if (!existing) {
        await tgApi("sendMessage", { chat_id: chatId, text: "❌ Product not found." });
      } else {
        const nextActive = existing.active === false;
        await db.from("products").update({ active: nextActive }).eq("id", id);
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `${nextActive ? "👁️ Visible" : "🙈 Hidden"}: <b>${escHtml(existing.title)}</b>`,
          parse_mode: "HTML",
        });
      }
    } else if (cmd === "/broadcast") {
      if (!argText) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/broadcast Flash Sale is Live!</code> (attach a photo if you want)",
          parse_mode: "HTML",
        });
      } else {
        let photoUrl = "";
        if (msg.photo && msg.photo.length) {
          const uploaded = await downloadTelegramPhotoToR2(msg.photo);
          photoUrl = uploaded.url;
        }
        const ok = await notifyTelegramGroup(
          "broadcast",
          `📢 <b>Store Announcement</b>\n\n${escHtml(argText)}`,
          { photoUrl, req }
        );
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: ok ? "✅ Broadcast sent to Telegram group!" : "⚠️ Could not send. Check TELEGRAM_GROUP_ID.",
        });
      }
    } else if (cmd === "/setbanner") {
      const [heroTitle, heroText] = argText.split("|").map((x) => x.trim());
      if (!heroTitle) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/setbanner Weekend Mega Sale | Up to 50% off sitewide</code>",
          parse_mode: "HTML",
        });
      } else {
        const cur = await getConfigDoc("settings", defaults.settings);
        const next = { ...cur, heroTitle: clean(heroTitle, 240) };
        if (heroText) next.heroText = clean(heroText, 1800);
        await setConfigDoc("settings", next);
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `✅ Hero banner updated live!\n📣 <b>${escHtml(next.heroTitle)}</b>`,
          parse_mode: "HTML",
        });
      }
    } else if (cmd === "/setmarquee") {
      if (!argText) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/setmarquee ⚡ Free Express Delivery Today!</code>",
          parse_mode: "HTML",
        });
      } else {
        const cur = await getConfigDoc("settings", defaults.settings);
        await setConfigDoc("settings", { ...cur, marqueeText: clean(argText, 700) });
        await tgApi("sendMessage", { chat_id: chatId, text: "✅ Top announcement bar updated live!" });
      }
    }

    res.json({ ok: true });
  } catch (e) {
    res.status(200).json({ ok: false, error: e.message });
  }
});

async function handleTelegramStats(chatId) {
  const db = requireDb();
  const [usersRes, prodsRes, ordersRes, txRes] = await Promise.all([
    db.from("users").select("id", { count: "exact", head: true }),
    db.from("products").select("id", { count: "exact", head: true }),
    db.from("orders").select("amount"),
    db.from("transactions").select("amount").eq("type", "deposit").eq("status", "completed"),
  ]);
  const ordersVal = (ordersRes.data || []).reduce((s, o) => s + money(o.amount), 0);
  const depositsVal = (txRes.data || []).reduce((s, t) => s + money(t.amount), 0);
  await tgApi("sendMessage", {
    chat_id: chatId,
    text:
      `📊 <b>Qikly Shop — Live Stats</b>\n\n` +
      `👥 Total Customers: <b>${usersRes.count || 0}</b>\n` +
      `📦 Products: <b>${prodsRes.count || defaultProducts.length}</b>\n` +
      `🛍️ Total Orders: <b>${(ordersRes.data || []).length}</b> (₹${ordersVal.toLocaleString("en-IN")})\n` +
      `💳 Total Deposits: <b>₹${depositsVal.toLocaleString("en-IN")}</b>`,
    parse_mode: "HTML",
  });
}

async function handleTelegramProducts(chatId) {
  const rows = await getAllProducts();
  if (!rows.length) {
    await tgApi("sendMessage", {
      chat_id: chatId,
      text: "📦 No custom products in Supabase yet. Send a photo with <code>/addproduct Title | Price | Category | Desc</code> to add one!",
      parse_mode: "HTML",
    });
    return;
  }
  for (const p of rows.slice(0, 10)) {
    await tgApi("sendMessage", {
      chat_id: chatId,
      text: `📦 <b>${escHtml(p.title)}</b>\n💰 ₹${money(p.amount).toLocaleString("en-IN")} • ${escHtml(
        p.category
      )} • ${p.active === false ? "🙈 Hidden" : "👁️ Visible"}\n🆔 <code>${escHtml(p.id)}</code>`,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "📢 Post Group", callback_data: `post_prod:${p.id}` },
            { text: p.active === false ? "👁️ Show" : "🙈 Hide", callback_data: `tog_prod:${p.id}` },
            { text: "🗑️ Delete", callback_data: `del_prod:${p.id}` },
          ],
        ],
      },
    });
  }
}

async function handleTelegramOrders(chatId) {
  const db = requireDb();
  const { data } = await db.from("orders").select("*").order("created_at", { ascending: false }).limit(8);
  if (!data || !data.length) {
    await tgApi("sendMessage", { chat_id: chatId, text: "🛍️ No orders placed yet." });
    return;
  }
  const lines = data.map(
    (o, i) => `${i + 1}. <b>${escHtml(o.product_title)}</b> — ₹${money(o.amount).toLocaleString("en-IN")} (${escHtml(o.status)})`
  );
  await tgApi("sendMessage", {
    chat_id: chatId,
    text: `🛍️ <b>Latest Orders</b>\n\n${lines.join("\n")}`,
    parse_mode: "HTML",
  });
}

app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    supabaseConfigured: !!(SUPABASE_URL && SUPABASE_SECRET_KEY),
    googleLoginConfigured: !!GOOGLE_CLIENT_ID,
    razorpayConfigured: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
    r2Configured: getR2Config().configured,
    telegramConfigured: !!getTelegramEnv().token,
    geminiConfigured: !!process.env.GEMINI_API_KEY,
  })
);

module.exports = app;
