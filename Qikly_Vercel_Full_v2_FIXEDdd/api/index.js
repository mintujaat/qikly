const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const admin = require("firebase-admin");
const { promisify } = require("util");

const app = express();
app.use(express.json({ limit: "14mb" }));

if (!admin.apps.length) {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON");
  const serviceAccount = typeof raw === "string" ? JSON.parse(raw) : raw;
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL || undefined,
  });
}

const db = admin.firestore();
const FieldValue = admin.firestore.FieldValue;
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "placeholder",
});

const ADMIN_COOKIE = "qikly_admin";
const SESSION_COOKIE = "qikly_session";
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || "change-this-password");
const SESSION_SECRET = String(process.env.SESSION_SECRET || ADMIN_PASSWORD);
const MIN_WITHDRAWAL = 450;
const DAY_MS = 24 * 60 * 60 * 1000;
const scrypt = promisify(crypto.scrypt);

const defaults = {
  settings: {
    siteName: "Qikly Diwali Store",
    tagline: "Festive Diwali Mega Sale • Fast Mobile Shopping & Instant Checkout.",
    heroTitle: "Diwali Mega Sale is Live",
    heroText:
      "Shop festive gifts, electronics, fashion & home decor at unbeatable Diwali prices with fast Razorpay wallet checkout.",
    marqueeText:
      "🪔 Diwali Mega Sale Live • Free Festive Delivery • Instant Razorpay Wallet Checkout • Live Telegram Deal Alerts •",
    about:
      "Qikly Diwali Store is a modern mobile-first shopping platform with instant wallet checkout, Cloudflare R2 media storage, and live Telegram store updates.",
    terms:
      "All orders placed on Qikly Diwali Store are subject to product availability and wallet/payment verification. Keep your account credentials secure.",
    privacy:
      "We collect only the account, profile, and order details necessary to fulfill your purchases and support requests. Payments are processed securely by Razorpay.",
    refund:
      "For duplicate or failed Razorpay payments, contact support with your Razorpay Payment ID. Approved refunds are credited back to your wallet or original payment method.",
    riskDisclosure:
      "Prices, festive discounts, and promotional offers are managed by the store administrator and may change during the sale.",
    supportEmail: "support@qikly.shop",
    minWithdrawal: MIN_WITHDRAWAL,
    referralReward: 50,
    currency: "INR",
    theme: {
      primary: "#f59e0b",
      secondary: "#f97316",
      background: "#120b1e",
      surface: "#1c1230",
      text: "#fffbeb",
      muted: "#c4b5d6",
      accent: "#fbbf24",
    },
  },
  chatbot: {
    name: "Qikly Diwali Assistant",
    topic:
      "Answer questions about Diwali sale products, prices, cart checkout, wallet top-ups, orders, withdrawals, referrals and general store support.",
    intro:
      "Namaste! 🪔 Main Qikly Diwali Assistant hoon. Products, offers, wallet, orders ya delivery ke baare mein kuch bhi pooch sakte ho.",
    prompt:
      "Be warm, concise, helpful and factual. Reply in Hindi/Hinglish unless the user writes in another language. Never fabricate order statuses or wallet balances.",
  },
  telegram: {
    notifyOrders: true,
    notifyProducts: true,
    notifySignups: true,
    notifyDeposits: true,
    notifyWithdrawals: true,
    notifySettings: true,
    groupIdOverride: "",
  },
};

const defaultInvestmentPlans = [
  {
    id: "diwali-earbuds-pro",
    title: "Festive ANC Wireless Earbuds Pro",
    category: "Electronics",
    badge: "BESTSELLER",
    amount: 1299,
    mrp: 2999,
    days: 1,
    dailyIncrease: 1,
    stock: 25,
    deliveryText: "Free Diwali Express Delivery",
    imageUrl:
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80",
    description:
      "Crystal clear sound, 40-hour battery backup, and festive gift box packaging.",
    active: true,
    sortOrder: 1,
  },
  {
    id: "diwali-diya-hamper",
    title: "Royal Brass Diya & Dry Fruit Gift Box",
    category: "Gifts",
    badge: "DIWALI SPECIAL",
    amount: 799,
    mrp: 1599,
    days: 1,
    dailyIncrease: 1,
    stock: 40,
    deliveryText: "Free Festive Gift Wrap",
    imageUrl:
      "https://images.unsplash.com/photo-1605810230434-7631ac76ec81?auto=format&fit=crop&w=900&q=80",
    description:
      "Handcrafted brass diyas paired with premium roasted almonds, cashews, and festive greeting card.",
    active: true,
    sortOrder: 2,
  },
  {
    id: "diwali-smartwatch",
    title: "AMOLED Festive Smart Watch Ultra",
    category: "Electronics",
    badge: "55% OFF",
    amount: 1899,
    mrp: 4299,
    days: 1,
    dailyIncrease: 1,
    stock: 18,
    deliveryText: "Free Diwali Express Delivery",
    imageUrl:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
    description:
      "Always-on AMOLED display, Bluetooth calling, health tracking, and metallic festive strap.",
    active: true,
    sortOrder: 3,
  },
  {
    id: "diwali-fairy-lights",
    title: "Warm Gold Curtain LED String Lights (300 LED)",
    category: "Home",
    badge: "FLASH DEAL",
    amount: 499,
    mrp: 1199,
    days: 1,
    dailyIncrease: 1,
    stock: 60,
    deliveryText: "Dispatch in 24 Hours",
    imageUrl:
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=900&q=80",
    description:
      "8 lighting modes, waterproof copper wire, ideal for balcony, living room & Diwali pooja decor.",
    active: true,
    sortOrder: 4,
  },
];

const defaultAiGurus = [
  { id: "qikly-ai", name: "Qikly AI", specialty: "AI Support", emoji: "✦", active: true, sortOrder: 1 },
];
const defaultAiPlans = [
  { id: "ai-10", name: "10 Minute Chat", price: 49, durationMinutes: 10, active: true, sortOrder: 1 },
  { id: "ai-30", name: "30 Minute Chat", price: 99, durationMinutes: 30, active: true, sortOrder: 2 },
];

const clean = (v, max = 5000) => String(v ?? "").trim().slice(0, max);
const cleanEmail = (v) => clean(v, 180).toLowerCase();
const num = (v) => Number(v);
const money = (v) => Math.round(Number(v) || 0);
const cleanHex = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v) : fallback);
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
async function currentUser(req) {
  const uid = verifyToken(parseCookies(req)[SESSION_COOKIE], "user", SESSION_SECRET);
  if (!uid) return null;
  const snap = await db.collection("users").doc(uid).get();
  if (!snap.exists || snap.data()?.active === false) return null;
  return { id: snap.id, ...snap.data() };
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

// ============================================================================
// CLOUDFLARE R2 STORAGE (Pure Node AWS Signature V4 — Zero extra SDK overhead)
// Uses: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
// Optional: R2_PUBLIC_URL (if unset, automatically served via /api/media/<key>)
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

  const sortedHeaderKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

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

  const url = `https://${host}${canonicalUri}`;
  return fetch(url, {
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
  const ext = extMap[mime] || "jpg";
  return { buffer, mime, ext };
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

// Serve R2 objects via /api/media/<key> so images work even without R2_PUBLIC_URL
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
  if (!adminIds.length) return false;
  return adminIds.includes(String(userId));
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
  if (!r.ok || !d.ok) {
    throw new Error(d.description || `Telegram API error (${r.status})`);
  }
  return d.result;
}

function resolvePublicImageUrl(url, req = null) {
  const u = clean(url, 1500);
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  const { siteUrl } = getTelegramEnv();
  if (siteUrl && u.startsWith("/")) return `${siteUrl}${u}`;
  if (req && req.headers?.host && u.startsWith("/")) {
    const proto = req.headers["x-forwarded-proto"] || "https";
    return `${proto}://${req.headers.host}${u}`;
  }
  return "";
}

async function getTelegramSettings() {
  const saved = await getDoc("settings", "telegram", defaults.telegram);
  return { ...defaults.telegram, ...saved };
}

async function notifyTelegramGroup(eventKey, htmlText, opts = {}) {
  try {
    const env = getTelegramEnv();
    if (!env.token) return false;
    const tgSettings = await getTelegramSettings();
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
        // Fallback to text message if Telegram cannot fetch photo URL
      }
    }
    await tgApi("sendMessage", {
      chat_id: targetChatId,
      text: htmlText.slice(0, 4000),
      parse_mode: "HTML",
      disable_web_page_preview: !!opts.disablePreview,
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

// ============================================================================
// CORE DATA HELPERS
// ============================================================================
function publicSettings(data = {}) {
  const s = { ...defaults.settings, ...data };
  s.theme = { ...defaults.settings.theme, ...(data.theme || {}) };
  return s;
}
async function getDoc(collection, id, fallback) {
  const snap = await db.collection(collection).doc(id).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : fallback;
}
async function listCollection(collection) {
  const snap = await db.collection(collection).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
async function getPlans() {
  const rows = await listCollection("investmentPlans");
  return (rows.length ? rows : defaultInvestmentPlans)
    .filter((x) => x.active !== false)
    .sort((a, b) => num(a.sortOrder || 0) - num(b.sortOrder || 0));
}
async function getAiGurus() {
  const rows = await listCollection("aiGurus");
  return (rows.length ? rows : defaultAiGurus)
    .filter((x) => x.active !== false)
    .sort((a, b) => num(a.sortOrder) - num(b.sortOrder));
}
async function getAiPlans() {
  const rows = await listCollection("aiPlans");
  return (rows.length ? rows : defaultAiPlans)
    .filter((x) => x.active !== false)
    .sort((a, b) => num(a.sortOrder) - num(b.sortOrder));
}

function dateMs(v) {
  if (!v) return 0;
  if (typeof v.toDate === "function") return v.toDate().getTime();
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : 0;
}
function jsonSafe(value) {
  if (value == null) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (typeof value === "object") {
    const out = {};
    Object.entries(value).forEach(([k, v]) => {
      out[k] = jsonSafe(v);
    });
    return out;
  }
  return value;
}

async function ensureWalletBuckets(uid) {
  const ref = db.collection("wallets").doc(uid);
  const snap = await ref.get();
  const data = snap.exists ? snap.data() : {};
  if (
    data &&
    Number.isFinite(Number(data.depositBalance)) &&
    Number.isFinite(Number(data.earningsBalance)) &&
    Number.isFinite(Number(data.bonusBalance)) &&
    Number(data.balanceSourceVersion || 0) >= 2
  ) {
    return {
      total: money(data.balance),
      deposit: money(data.depositBalance),
      earnings: money(data.earningsBalance),
      bonus: money(data.bonusBalance),
    };
  }
  const txSnap = await db.collection("transactions").where("uid", "==", uid).get();
  const rows = txSnap.docs.map((d) => d.data()).sort((a, b) => dateMs(a.createdAt) - dateMs(b.createdAt));
  let deposit = 0,
    earnings = 0,
    bonus = 0;
  for (const tx of rows) {
    const amount = money(tx.amount);
    const status = String(tx.status || "");
    if (status === "rejected") continue;
    if (tx.type === "deposit" && status === "completed") deposit += amount;
    else if (tx.type === "return" && status === "completed") earnings += amount;
    else if (tx.type === "referral_bonus" && status === "completed") bonus += amount;
    else if (tx.type === "admin_adjustment" && status === "completed") {
      if (amount >= 0) deposit += amount;
      else {
        let need = Math.abs(amount);
        const a = Math.min(deposit, need);
        deposit -= a;
        need -= a;
        const b = Math.min(bonus, need);
        bonus -= b;
        need -= b;
        const c = Math.min(earnings, need);
        earnings -= c;
        need -= c;
      }
    } else if (tx.type === "investment" && amount < 0 && status === "completed") {
      let need = Math.abs(amount);
      const a = Math.min(deposit, need);
      deposit -= a;
      need -= a;
      const b = Math.min(bonus, need);
      bonus -= b;
      need -= b;
      const c = Math.min(earnings, need);
      earnings -= c;
      need -= c;
    } else if (tx.type === "withdrawal" && status !== "rejected") {
      earnings = Math.max(0, earnings - Math.abs(amount));
    }
  }
  const currentTotal = money(snap.exists ? data.balance : deposit + earnings + bonus);
  const diff = money(currentTotal - money(deposit + earnings + bonus));
  if (diff > 0) deposit += diff;
  else if (diff < 0) {
    let need = Math.abs(diff);
    const a = Math.min(earnings, need);
    earnings -= a;
    need -= a;
    const b = Math.min(bonus, need);
    bonus -= b;
    need -= b;
    deposit = Math.max(0, deposit - need);
  }
  await ref.set(
    {
      uid,
      balance: money(currentTotal),
      depositBalance: money(deposit),
      earningsBalance: money(earnings),
      bonusBalance: money(bonus),
      balanceSourceVersion: 2,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  return {
    total: money(currentTotal),
    deposit: money(deposit),
    earnings: money(earnings),
    bonus: money(bonus),
  };
}

async function settleEarnings(uid) {
  await ensureWalletBuckets(uid);
  const invSnap = await db.collection("investments").where("uid", "==", uid).get();
  const walletRef = db.collection("wallets").doc(uid);
  let totalCredit = 0;
  const updates = [];
  const now = Date.now();
  invSnap.docs.forEach((doc) => {
    const x = doc.data();
    const start = dateMs(x.startAt);
    const end = Math.min(now, dateMs(x.endAt));
    const totalDays = Math.max(0, Number(x.days) || 0);
    const elapsed = start ? Math.min(totalDays, Math.floor(Math.max(0, end - start) / DAY_MS)) : 0;
    const creditedDays = Number(x.creditedDays || 0);
    const deltaDays = Math.max(0, elapsed - creditedDays);
    if (deltaDays > 0 && money(x.dailyIncrease) > 1) {
      const credit = deltaDays * money(x.dailyIncrease);
      totalCredit += credit;
      updates.push({ ref: doc.ref, deltaDays, credit, complete: elapsed >= totalDays });
    } else if (elapsed >= totalDays && x.status === "active") {
      updates.push({ ref: doc.ref, deltaDays: 0, credit: 0, complete: true });
    }
  });
  if (!totalCredit && !updates.some((x) => x.complete)) return 0;
  await db.runTransaction(async (tx) => {
    const walletSnap = await tx.get(walletRef);
    const wallet = walletSnap.exists ? walletSnap.data() : {};
    const currentBalance = money(wallet.balance);
    const currentEarnings = money(wallet.earningsBalance);
    if (totalCredit)
      tx.set(
        walletRef,
        {
          uid,
          balance: currentBalance + totalCredit,
          earningsBalance: currentEarnings + totalCredit,
          depositBalance: money(wallet.depositBalance),
          bonusBalance: money(wallet.bonusBalance),
          balanceSourceVersion: 2,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    updates.forEach((u) => {
      const patch = {};
      if (u.deltaDays) patch.creditedDays = admin.firestore.FieldValue.increment(u.deltaDays);
      if (u.complete) {
        patch.status = "completed";
        patch.completedAt = FieldValue.serverTimestamp();
      }
      if (Object.keys(patch).length) tx.set(u.ref, patch, { merge: true });
    });
  });
  if (totalCredit) {
    const batch = db.batch();
    updates
      .filter((x) => x.credit > 0)
      .forEach((u) =>
        batch.set(db.collection("transactions").doc(), {
          uid,
          type: "return",
          amount: u.credit,
          status: "completed",
          title: "Reward cashback credit",
          description: `Credited (${u.deltaDays} day${u.deltaDays > 1 ? "s" : ""}).`,
          referenceId: u.ref.id,
          createdAt: FieldValue.serverTimestamp(),
          source: "plan_earnings",
        })
      );
    await batch.commit();
  }
  return totalCredit;
}

async function getWalletBreakdown(uid) {
  await ensureWalletBuckets(uid);
  const snap = await db.collection("wallets").doc(uid).get();
  const data = snap.exists ? snap.data() : {};
  return {
    total: money(data.balance),
    deposit: money(data.depositBalance),
    earnings: money(data.earningsBalance),
    bonus: money(data.bonusBalance),
    withdrawable: money(data.earningsBalance),
  };
}
async function getWallet(uid) {
  const b = await getWalletBreakdown(uid);
  return b.total;
}
function sanitizeUser(user) {
  const { passwordHash, ...safe } = user || {};
  return safe;
}

async function createReferralCode() {
  for (let i = 0; i < 8; i++) {
    const code = `QIKLY${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const snap = await db.collection("users").where("referralCode", "==", code).limit(1).get();
    if (snap.empty) return code;
  }
  return `QIKLY${Date.now().toString(36).toUpperCase()}`;
}
async function ensureReferralCode(uid) {
  const ref = db.collection("users").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return "";
  const current = clean(snap.data().referralCode, 40).toUpperCase();
  if (current) return current;
  const code = await createReferralCode();
  await ref.set({ referralCode: code, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return code;
}
async function getReferralInfo(uid) {
  const userRef = db.collection("users").doc(uid);
  const userSnap = await userRef.get();
  const code = userSnap.exists
    ? clean(userSnap.data().referralCode, 40).toUpperCase() || (await ensureReferralCode(uid))
    : "";
  const snap = await db.collection("referrals").where("referrerUid", "==", uid).get();
  const referrals = snap.docs
    .map((d) => jsonSafe({ id: d.id, ...d.data() }))
    .sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt));
  const users = await Promise.all(
    referrals.map(async (r) => {
      const rs = await db.collection("users").doc(r.referredUid).get();
      const u = rs.exists ? rs.data() : {};
      return { ...r, name: clean(u.name, 100) || "Member", email: cleanEmail(u.email) };
    })
  );
  return { code, count: users.length, users };
}

async function userDashboard(uid) {
  await settleEarnings(uid);
  const savedSettings = await getDoc("settings", "main", defaults.settings);
  const [userSnap, walletSnap, invSnap, txSnap] = await Promise.all([
    db.collection("users").doc(uid).get(),
    db.collection("wallets").doc(uid).get(),
    db.collection("investments").where("uid", "==", uid).get(),
    db.collection("transactions").where("uid", "==", uid).get(),
  ]);
  const user = { id: userSnap.id, ...userSnap.data() };
  const investments = invSnap.docs
    .map((d) => jsonSafe({ id: d.id, ...d.data() }))
    .sort((a, b) => dateMs(b.startAt) - dateMs(a.startAt));
  const transactions = txSnap.docs
    .map((d) => jsonSafe({ id: d.id, ...d.data() }))
    .sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt))
    .slice(0, 200);
  const referral = await getReferralInfo(uid);
  const wallet = walletSnap.exists ? walletSnap.data() : {};
  return jsonSafe({
    user: sanitizeUser({ ...user, referralCode: referral.code }),
    wallet: money(wallet.balance),
    walletBreakdown: {
      total: money(wallet.balance),
      deposit: money(wallet.depositBalance),
      earnings: money(wallet.earningsBalance),
      bonus: money(wallet.bonusBalance),
      withdrawable: money(wallet.earningsBalance),
    },
    investments,
    transactions,
    minWithdrawal: Math.max(1, money(savedSettings.minWithdrawal) || MIN_WITHDRAWAL),
    referral,
  });
}

async function processWithdrawalAction(id, action) {
  const ref = db.collection("withdrawals").doc(id);
  const txSnap = await db.collection("transactions").where("referenceId", "==", id).limit(1).get();
  let processedWithdrawal = null;
  await db.runTransaction(async (t) => {
    const wsnap = await t.get(ref);
    if (!wsnap.exists) throw new Error("Withdrawal not found.");
    const w = wsnap.data();
    processedWithdrawal = { id, ...w };
    if (w.status !== "pending") return;
    if (txSnap.empty) throw new Error("Linked transaction not found.");
    const txRef = txSnap.docs[0].ref;
    if (action === "approve") {
      t.set(ref, { status: "approved", processedAt: FieldValue.serverTimestamp() }, { merge: true });
      t.set(
        txRef,
        { status: "completed", description: `Admin approved payout to ${w.upiId}` },
        { merge: true }
      );
    } else {
      const wr = db.collection("wallets").doc(w.uid);
      const wallet = await t.get(wr);
      const wd = wallet.exists ? wallet.data() : {};
      const bal = money(wd.balance);
      const earnings = money(wd.earningsBalance);
      t.set(
        wr,
        {
          uid: w.uid,
          balance: bal + money(w.amount),
          earningsBalance: earnings + money(w.amount),
          depositBalance: money(wd.depositBalance),
          bonusBalance: money(wd.bonusBalance),
          balanceSourceVersion: 2,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      t.set(ref, { status: "rejected", processedAt: FieldValue.serverTimestamp() }, { merge: true });
      t.set(
        txRef,
        {
          status: "rejected",
          description: "Withdrawal rejected; amount returned to withdrawable balance.",
        },
        { merge: true }
      );
    }
  });
  return processedWithdrawal;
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
    minWithdrawal: MIN_WITHDRAWAL,
    r2Configured: getR2Config().configured,
    telegramConfigured: !!getTelegramEnv().token,
  })
);

app.get("/api/public/data", async (req, res) => {
  try {
    const [settings, chatbot, plans, aiGurus, aiPlans] = await Promise.all([
      getDoc("settings", "main", defaults.settings),
      getDoc("chatbot", "main", defaults.chatbot),
      getPlans(),
      getAiGurus(),
      getAiPlans(),
    ]);
    res.json({
      settings: publicSettings(settings),
      plans: aiPlans,
      investmentPlans: plans,
      products: plans,
      gurus: aiGurus,
      chatbot: {
        name: clean(chatbot.name, 80) || defaults.chatbot.name,
        intro: clean(chatbot.intro, 700) || defaults.chatbot.intro,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load public data." });
  }
});

// ============================================================================
// USER AUTHENTICATION
// ============================================================================
app.post("/api/auth/signup", async (req, res) => {
  try {
    const name = clean(req.body.name, 100);
    const email = cleanEmail(req.body.email);
    const password = String(req.body.password || "");
    const referralCode = clean(req.body.referralCode, 40).toUpperCase();
    if (name.length < 2) return res.status(400).json({ error: "Name is required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ error: "Enter a valid email." });
    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    const existing = await db.collection("users").where("email", "==", email).limit(1).get();
    if (!existing.empty)
      return res.status(409).json({ error: "An account with this email already exists." });
    let referrer = null;
    if (referralCode) {
      const rs = await db.collection("users").where("referralCode", "==", referralCode).limit(1).get();
      if (!rs.empty) referrer = { id: rs.docs[0].id, ...rs.docs[0].data() };
    }
    const ref = db.collection("users").doc();
    const newReferralCode = await createReferralCode();
    await ref.set({
      name,
      email,
      passwordHash: await hashPassword(password),
      active: true,
      upiId: "",
      phone: "",
      profileImage: "",
      referralCode: newReferralCode,
      referredBy: referrer?.id || "",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await db.collection("wallets").doc(ref.id).set({
      uid: ref.id,
      balance: 0,
      depositBalance: 0,
      earningsBalance: 0,
      bonusBalance: 0,
      balanceSourceVersion: 2,
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (referrer) {
      await db.collection("referrals").doc(ref.id).set({
        referrerUid: referrer.id,
        referredUid: ref.id,
        referralCode,
        createdAt: FieldValue.serverTimestamp(),
        status: "joined",
      });
    }
    setCookie(res, SESSION_COOKIE, createToken("user", ref.id, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    await notifyTelegramGroup(
      "notifySignups",
      `🆕 <b>New Customer Signup</b>\n👤 Name: ${escHtml(name)}\n📧 Email: ${escHtml(email)}${
        referrer ? `\n🎁 Referred by: ${escHtml(referrer.name || referralCode)}` : ""
      }`,
      { req }
    );
    res.json({ ok: true, user: { id: ref.id, name, email, balance: 0, referralCode: newReferralCode } });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to create account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = cleanEmail(req.body.email);
    const password = String(req.body.password || "");
    const snap = await db.collection("users").where("email", "==", email).limit(1).get();
    if (snap.empty || !(await verifyPassword(password, snap.docs[0].data().passwordHash)))
      return res.status(401).json({ error: "Invalid email or password." });
    const user = { id: snap.docs[0].id, ...snap.docs[0].data() };
    if (user.active === false) return res.status(403).json({ error: "This account is disabled." });
    setCookie(res, SESSION_COOKIE, createToken("user", user.id, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    res.json({ ok: true, user: sanitizeUser(user), balance: await getWallet(user.id) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Login failed." });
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
    const referralCode = await ensureReferralCode(u.id);
    const safe = sanitizeUser({ ...u, referralCode });
    res.json({ authenticated: true, user: safe, balance: await getWallet(u.id) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// USER PROFILE, WALLET, ORDERS & WITHDRAWALS
// ============================================================================
app.get("/api/user/dashboard", guardUser, async (req, res) => {
  try {
    res.json(await userDashboard(req.user.id));
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load dashboard." });
  }
});

app.post("/api/user/profile", guardUser, async (req, res) => {
  try {
    const currentSnap = await db.collection("users").doc(req.user.id).get();
    const current = currentSnap.exists ? currentSnap.data() : {};
    const name = clean(req.body.name, 100);
    const phone = clean(req.body.phone, 30);
    const address = clean(req.body.address, 400);
    const requestedUpi = clean(req.body.upiId, 120);
    if (name.length < 2) return res.status(400).json({ error: "Name is required." });
    const existingUpi = clean(current.upiId, 120);
    if (existingUpi && requestedUpi && requestedUpi !== existingUpi) {
      return res.status(409).json({ error: "UPI ID can only be changed by admin after the first save." });
    }
    const upiId = existingUpi || requestedUpi;
    const patch = { name, phone, address, upiId, updatedAt: FieldValue.serverTimestamp() };
    await db.collection("users").doc(req.user.id).set(patch, { merge: true });
    res.json({ ok: true, user: sanitizeUser({ ...req.user, ...patch }) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to save profile." });
  }
});

app.get("/api/user/transactions", guardUser, async (req, res) => {
  try {
    await settleEarnings(req.user.id);
    const snap = await db.collection("transactions").where("uid", "==", req.user.id).get();
    res.json({
      transactions: jsonSafe(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt))
          .slice(0, 300)
      ),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/user/referrals", guardUser, async (req, res) => {
  try {
    const [info, settings] = await Promise.all([
      getReferralInfo(req.user.id),
      getDoc("settings", "main", defaults.settings),
    ]);
    info.rewardAmount = Math.max(0, money(settings.referralReward));
    res.json(info);
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load referrals." });
  }
});

// User profile image upload -> Cloudflare R2
app.post("/api/user/profile-image", guardUser, async (req, res) => {
  try {
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const uploaded = await uploadBufferToR2(buffer, {
      folder: "avatars",
      ext,
      contentType: mime,
      prefix: `u_${req.user.id.slice(0, 12)}`,
    });
    const profileImage = uploaded.url;
    await db
      .collection("users")
      .doc(req.user.id)
      .set({ profileImage, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    res.json({ ok: true, profileImage, key: uploaded.key });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to upload profile image to R2." });
  }
});

// Wallet / Razorpay deposits
app.post("/api/wallet/create-order", guardUser, async (req, res) => {
  try {
    const amount = money(req.body.amount);
    if (amount < 1 || amount > 10000000)
      return res.status(400).json({ error: "Enter a valid amount between ₹1 and ₹1,00,00,000." });
    const order = await razorpay.orders.create({
      amount: amount * 100,
      currency: "INR",
      receipt: `qikly_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      notes: { uid: req.user.id },
    });
    await db.collection("transactions").doc(order.id).set({
      uid: req.user.id,
      type: "deposit",
      amount,
      status: "created",
      title: "Wallet deposit",
      description: "Razorpay wallet top-up",
      orderId: order.id,
      createdAt: FieldValue.serverTimestamp(),
    });
    res.json({ ok: true, orderId: order.id, amount: order.amount, currency: order.currency });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to create payment order." });
  }
});

app.post("/api/wallet/verify-payment", guardUser, async (req, res) => {
  try {
    await ensureWalletBuckets(req.user.id);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature)
      return res.status(400).json({ error: "Incomplete Razorpay response." });
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (!timingSafeEqualText(expected, razorpay_signature))
      return res.status(400).json({ error: "Payment signature verification failed." });
    const ref = db.collection("transactions").doc(razorpay_order_id);
    const snap = await ref.get();
    if (!snap.exists || snap.data().uid !== req.user.id || snap.data().type !== "deposit")
      return res.status(404).json({ error: "Deposit order not found." });
    const tx = snap.data();
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.status !== "captured" || payment.order_id !== razorpay_order_id)
      return res.status(400).json({ error: "Payment is not valid or captured." });
    if (money(payment.amount) !== money(tx.amount) * 100)
      return res.status(400).json({ error: "Payment amount does not match." });
    if (tx.status !== "completed") {
      await db.runTransaction(async (t) => {
        const tr = await t.get(ref);
        if (tr.data()?.status === "completed") return;
        const walletRef = db.collection("wallets").doc(req.user.id);
        const ws = await t.get(walletRef);
        const wd = ws.exists ? ws.data() : {};
        const bal = money(wd.balance);
        const deposit = money(wd.depositBalance);
        t.set(
          walletRef,
          {
            uid: req.user.id,
            balance: bal + money(tx.amount),
            depositBalance: deposit + money(tx.amount),
            earningsBalance: money(wd.earningsBalance),
            bonusBalance: money(wd.bonusBalance),
            balanceSourceVersion: 2,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        t.set(
          ref,
          { status: "completed", paymentId: razorpay_payment_id, verifiedAt: FieldValue.serverTimestamp() },
          { merge: true }
        );
      });
      await notifyTelegramGroup(
        "notifyDeposits",
        `💳 <b>Wallet Top-up Received</b>\n👤 Customer: ${escHtml(req.user.name || req.user.email)}\n💰 Amount: <b>₹${money(
          tx.amount
        ).toLocaleString("en-IN")}</b>\n🧾 Payment ID: <code>${escHtml(razorpay_payment_id)}</code>`,
        { req }
      );
    }
    res.json({ ok: true, balance: await getWallet(req.user.id) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Payment verification failed." });
  }
});

// Product Purchase / Order Checkout (preserves /api/investments/buy for full compatibility)
app.post("/api/investments/buy", guardUser, async (req, res) => {
  try {
    const plans = await getPlans();
    const plan = plans.find((p) => p.id === String(req.body.planId));
    if (!plan) return res.status(404).json({ error: "Product not found." });
    const amount = money(plan.amount);
    const days = Math.max(1, money(plan.days) || 1);
    const dailyIncrease = Math.max(1, money(plan.dailyIncrease) || 1);
    if (amount <= 0) return res.status(400).json({ error: "This product is not configured correctly." });
    await settleEarnings(req.user.id);
    const settings = await getDoc("settings", "main", defaults.settings);
    const referralReward = Math.max(0, money(settings.referralReward));
    const referralSnap = await db.collection("referrals").where("referredUid", "==", req.user.id).limit(1).get();
    const referralRef = referralSnap.empty ? null : referralSnap.docs[0].ref;
    if (referralRef) {
      const referralSeed = await referralRef.get();
      const referrerUid = referralSeed.exists ? referralSeed.data().referrerUid : "";
      if (referrerUid) await ensureWalletBuckets(referrerUid);
    }
    const ref = db.collection("investments").doc();
    await db.runTransaction(async (t) => {
      const walletRef = db.collection("wallets").doc(req.user.id);
      const ws = await t.get(walletRef);
      const wd = ws.exists ? ws.data() : {};
      const bal = money(wd.balance);
      const deposit = money(wd.depositBalance);
      const bonus = money(wd.bonusBalance);
      const earnings = money(wd.earningsBalance);
      if (bal < amount)
        throw new Error(`Insufficient balance. Add ₹${money(amount - bal).toLocaleString("en-IN")} more.`);

      const referralState = referralRef ? await t.get(referralRef) : null;
      const referralData = referralState?.exists ? referralState.data() : null;
      let referrerWalletRef = null,
        referrerWalletSnap = null,
        reward = 0;
      const shouldProcessFirstPlan = !!referralData && !referralData.firstPlanPurchasedAt;
      if (shouldProcessFirstPlan) {
        reward = referralReward;
        if (referralData.referrerUid) {
          referrerWalletRef = db.collection("wallets").doc(referralData.referrerUid);
          referrerWalletSnap = await t.get(referrerWalletRef);
        }
      }

      const start = new Date();
      const end = new Date(start.getTime() + days * DAY_MS);
      let needToSpend = amount;
      const spendDeposit = Math.min(deposit, needToSpend);
      needToSpend -= spendDeposit;
      const spendBonus = Math.min(bonus, needToSpend);
      needToSpend -= spendBonus;
      const spendEarnings = Math.min(earnings, needToSpend);
      needToSpend -= spendEarnings;
      if (needToSpend > 0) throw new Error("Insufficient balance.");

      t.set(
        walletRef,
        {
          uid: req.user.id,
          balance: bal - amount,
          depositBalance: deposit - spendDeposit,
          bonusBalance: bonus - spendBonus,
          earningsBalance: earnings - spendEarnings,
          balanceSourceVersion: 2,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      t.set(ref, {
        uid: req.user.id,
        planId: plan.id,
        planTitle: clean(plan.title, 160),
        imageUrl: clean(plan.imageUrl, 1200),
        category: clean(plan.category, 60) || "Diwali Deal",
        amount,
        days,
        dailyIncrease,
        startAt: start,
        endAt: end,
        creditedDays: 0,
        status: "active",
        createdAt: FieldValue.serverTimestamp(),
      });
      t.set(db.collection("transactions").doc(), {
        uid: req.user.id,
        type: "investment",
        amount: -amount,
        status: "completed",
        title: `Order placed: ${clean(plan.title, 160)}`,
        description: `Diwali Store order`,
        referenceId: ref.id,
        createdAt: FieldValue.serverTimestamp(),
      });

      if (shouldProcessFirstPlan && referralData.referrerUid) {
        const referrerWalletData = referrerWalletSnap?.exists ? referrerWalletSnap.data() : {};
        const currentReferrerBalance = money(referrerWalletData.balance);
        const currentBonus = money(referrerWalletData.bonusBalance);
        t.set(
          referrerWalletRef,
          {
            uid: referralData.referrerUid,
            balance: currentReferrerBalance + reward,
            bonusBalance: currentBonus + reward,
            depositBalance: money(referrerWalletData.depositBalance),
            earningsBalance: money(referrerWalletData.earningsBalance),
            balanceSourceVersion: 2,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        t.set(
          referralRef,
          {
            firstPlanPurchasedAt: FieldValue.serverTimestamp(),
            rewardPaid: true,
            rewardAmount: reward,
            rewardPaidAt: FieldValue.serverTimestamp(),
            status: reward > 0 ? "rewarded" : "qualified",
          },
          { merge: true }
        );
        if (reward > 0) {
          t.set(db.collection("transactions").doc(), {
            uid: referralData.referrerUid,
            type: "referral_bonus",
            amount: reward,
            status: "completed",
            title: "Referral order bonus",
            description: `One-time bonus for ${clean(req.user.name, 100) || "a referred user"}'s first order.`,
            referenceId: ref.id,
            createdAt: FieldValue.serverTimestamp(),
          });
        }
      } else if (referralData && !referralData.firstPlanPurchasedAt) {
        t.set(
          referralRef,
          { firstPlanPurchasedAt: FieldValue.serverTimestamp(), rewardPaid: true, rewardAmount: 0, status: "qualified" },
          { merge: true }
        );
      }
    });

    await notifyTelegramGroup(
      "notifyOrders",
      `🛍️ <b>New Diwali Store Order!</b>\n🪔 Product: <b>${escHtml(plan.title)}</b>\n💰 Amount: <b>₹${amount.toLocaleString(
        "en-IN"
      )}</b>\n👤 Buyer: ${escHtml(req.user.name || "Customer")} (${escHtml(req.user.email)})\n🆔 Order ID: <code>${
        ref.id
      }</code>`,
      { photoUrl: plan.imageUrl, req }
    );

    res.json({ ok: true, orderId: ref.id, balance: await getWallet(req.user.id), referralBonus: referralReward });
  } catch (e) {
    res.status(400).json({ error: e.message || "Unable to complete order." });
  }
});

// Withdrawals
app.post("/api/withdrawals", guardUser, async (req, res) => {
  try {
    const settings = await getDoc("settings", "main", defaults.settings);
    const minWithdrawal = Math.max(1, money(settings.minWithdrawal) || MIN_WITHDRAWAL);
    const amount = money(req.body.amount);
    await settleEarnings(req.user.id);
    if (amount < minWithdrawal)
      return res.status(400).json({ error: `Minimum withdrawal is ₹${minWithdrawal}.` });
    const userSnap = await db.collection("users").doc(req.user.id).get();
    const user = userSnap.data() || {};
    const upiId = clean(user.upiId, 120);
    if (!upiId) return res.status(400).json({ error: "Add a UPI ID in your profile first." });
    const withdrawalRef = db.collection("withdrawals").doc();
    const txRef = db.collection("transactions").doc();
    await db.runTransaction(async (t) => {
      const walletRef = db.collection("wallets").doc(req.user.id);
      const ws = await t.get(walletRef);
      const wd = ws.exists ? ws.data() : {};
      const earnings = money(wd.earningsBalance);
      const bal = money(wd.balance);
      if (earnings < amount)
        throw new Error(`Only withdrawable earnings can be withdrawn. Available: ₹${money(earnings)}.`);
      t.set(
        walletRef,
        {
          uid: req.user.id,
          balance: bal - amount,
          earningsBalance: earnings - amount,
          depositBalance: money(wd.depositBalance),
          bonusBalance: money(wd.bonusBalance),
          balanceSourceVersion: 2,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      t.set(withdrawalRef, {
        uid: req.user.id,
        amount,
        upiId,
        status: "pending",
        requestedAt: FieldValue.serverTimestamp(),
        processedAt: null,
        source: "plan_earnings",
      });
      t.set(txRef, {
        uid: req.user.id,
        type: "withdrawal",
        amount: -amount,
        status: "pending",
        title: "Withdrawal request",
        description: `Requested to ${upiId}`,
        referenceId: withdrawalRef.id,
        createdAt: FieldValue.serverTimestamp(),
        source: "plan_earnings",
      });
    });

    await notifyTelegramGroup(
      "notifyWithdrawals",
      `💸 <b>New Withdrawal Request</b>\n👤 User: ${escHtml(user.name || req.user.email)}\n💰 Amount: <b>₹${amount.toLocaleString(
        "en-IN"
      )}</b>\n🏦 UPI: <code>${escHtml(upiId)}</code>\n🆔 ID: <code>${withdrawalRef.id}</code>`,
      {
        req,
        replyMarkup: {
          inline_keyboard: [
            [
              { text: "✅ Approve Payout", callback_data: `wd_approve:${withdrawalRef.id}` },
              { text: "❌ Reject & Refund", callback_data: `wd_reject:${withdrawalRef.id}` },
            ],
          ],
        },
      }
    );

    res.json({
      ok: true,
      message: "Withdrawal request submitted for admin review.",
      balance: await getWallet(req.user.id),
    });
  } catch (e) {
    res.status(400).json({ error: e.message || "Unable to create withdrawal request." });
  }
});

// Support chatbot
app.post("/api/chatbot", async (req, res) => {
  try {
    const [chatbot, settings, plans] = await Promise.all([
      getDoc("chatbot", "main", defaults.chatbot),
      getDoc("settings", "main", defaults.settings),
      getPlans(),
    ]);
    const message = clean(req.body.message, 1200);
    if (!message) return res.status(400).json({ error: "Message is required." });
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-8) : [];
    const contents = [];
    history.forEach((item) => {
      if (item?.role === "user" || item?.role === "model")
        contents.push({ role: item.role, parts: [{ text: clean(item.text, 1200) }] });
    });
    contents.push({ role: "user", parts: [{ text: message }] });
    const productContext = plans
      .map((p) => `${p.title} (${p.category || "Deal"}): ₹${money(p.amount)}`)
      .join(" | ");
    const system = `You are ${clean(chatbot.name, 80) || defaults.chatbot.name}, the shopping assistant for ${clean(
      settings.siteName,
      120
    )}.\nAdmin topic: ${clean(chatbot.topic, 1800)}\nInstructions: ${clean(
      chatbot.prompt,
      1800
    )}\nStore summary: ${clean(
      settings.heroText,
      1800
    )}\nAvailable products: ${productContext}\nNever fabricate balances or order statuses. Keep replies concise and helpful.`;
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
  if (!timingSafeEqualText(password, ADMIN_PASSWORD))
    return res.status(401).json({ error: "Wrong password." });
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
    const [
      settings,
      chatbot,
      telegramSettings,
      plans,
      withdrawals,
      users,
      transactions,
      aiGurus,
      aiPlans,
      referrals,
      orders,
    ] = await Promise.all([
      getDoc("settings", "main", defaults.settings),
      getDoc("chatbot", "main", defaults.chatbot),
      getTelegramSettings(),
      listCollection("investmentPlans"),
      listCollection("withdrawals"),
      listCollection("users"),
      listCollection("transactions"),
      listCollection("aiGurus"),
      listCollection("aiPlans"),
      listCollection("referrals"),
      listCollection("investments"),
    ]);
    const activePlans = plans.length ? plans : defaultInvestmentPlans;
    const paidDeposits = transactions.filter((t) => t.type === "deposit" && t.status === "completed");
    const pendingW = withdrawals.filter((w) => w.status === "pending");
    const usersWithBalances = await Promise.all(
      users.map(async (u) => ({ ...sanitizeUser(u), balance: await getWallet(u.id) }))
    );
    const tgEnv = getTelegramEnv();
    const r2Cfg = getR2Config();
    const stats = {
      users: users.length,
      depositTotal: paidDeposits.reduce((s, x) => s + money(x.amount), 0),
      ordersCount: orders.length,
      ordersTotal: orders.reduce((s, x) => s + money(x.amount), 0),
      pendingWithdrawals: pendingW.reduce((s, x) => s + money(x.amount), 0),
      pendingWithdrawalCount: pendingW.length,
      activePlans: activePlans.filter((x) => x.active !== false).length,
      referrals: referrals.length,
    };
    res.set("Cache-Control", "no-store");
    res.json(
      jsonSafe({
        settings: publicSettings(settings),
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
        plans: activePlans.sort((a, b) => num(a.sortOrder || 0) - num(b.sortOrder || 0)),
        withdrawals: withdrawals.sort((a, b) => dateMs(b.requestedAt) - dateMs(a.requestedAt)),
        users: usersWithBalances.sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt)),
        transactions: transactions.sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt)).slice(0, 500),
        referrals: referrals.sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt)),
        orders: orders.sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt)).slice(0, 200),
        aiGurus: aiGurus.length ? aiGurus : defaultAiGurus,
        aiPlans: aiPlans.length ? aiPlans : defaultAiPlans,
        stats,
      })
    );
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load admin data." });
  }
});

app.post("/api/admin/settings", guardAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const theme = b.theme || {};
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
      riskDisclosure: clean(b.riskDisclosure, 2500),
      supportEmail: cleanEmail(b.supportEmail),
      minWithdrawal: Math.max(1, money(b.minWithdrawal) || MIN_WITHDRAWAL),
      referralReward: Math.max(0, money(b.referralReward)),
      currency: "INR",
      theme: {
        primary: cleanHex(theme.primary, defaults.settings.theme.primary),
        secondary: cleanHex(theme.secondary, defaults.settings.theme.secondary),
        background: cleanHex(theme.background, defaults.settings.theme.background),
        surface: cleanHex(theme.surface, defaults.settings.theme.surface),
        text: cleanHex(theme.text, defaults.settings.theme.text),
        muted: cleanHex(theme.muted, defaults.settings.theme.muted),
        accent: cleanHex(theme.accent, defaults.settings.theme.accent),
      },
    };
    await db.collection("settings").doc("main").set(payload, { merge: true });
    await notifyTelegramGroup(
      "notifySettings",
      `⚙️ <b>Store Settings Updated</b>\n🏪 Store: ${escHtml(payload.siteName)}\n🪔 Banner: ${escHtml(
        payload.heroTitle
      )}`,
      { req }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to save settings." });
  }
});

app.post("/api/admin/chatbot", guardAdmin, async (req, res) => {
  try {
    await db.collection("chatbot").doc("main").set(
      {
        name: clean(req.body.name, 80) || defaults.chatbot.name,
        intro: clean(req.body.intro, 800),
        topic: clean(req.body.topic, 2500),
        prompt: clean(req.body.prompt, 2500),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin Image Upload -> Cloudflare R2
app.post("/api/admin/upload-image", guardAdmin, async (req, res) => {
  try {
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const folder = clean(req.body?.folder, 40) || "products";
    const prefix = clean(req.body?.name, 40) || "prod";
    const uploaded = await uploadBufferToR2(buffer, { folder, ext, contentType: mime, prefix });
    res.json({ ok: true, imageUrl: uploaded.url, displayUrl: uploaded.url, key: uploaded.key });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to upload image to Cloudflare R2." });
  }
});

// Product Create / Update
async function handleSaveProduct(req, res) {
  try {
    const isNew = !clean(req.body.id, 80);
    const id = clean(req.body.id, 80) || `prod_${Date.now()}`;
    const amount = money(req.body.amount);
    const mrp = Math.max(amount, money(req.body.mrp) || 0);
    const payload = {
      title: clean(req.body.title, 160),
      category: clean(req.body.category, 60) || "Deals",
      badge: clean(req.body.badge, 40) || "DIWALI DEAL",
      amount,
      mrp: mrp > amount ? mrp : 0,
      days: Math.max(1, money(req.body.days) || 1),
      dailyIncrease: Math.max(1, money(req.body.dailyIncrease) || 1),
      stock: Math.max(0, money(req.body.stock ?? 50)),
      deliveryText: clean(req.body.deliveryText, 120) || "Free Diwali Express Delivery",
      imageUrl: clean(req.body.imageUrl, 1200),
      description: clean(req.body.description, 1600),
      active: req.body.active !== false,
      sortOrder: money(req.body.sortOrder) || Date.now(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!payload.title || !payload.amount || !isValidMediaUrl(payload.imageUrl)) {
      return res
        .status(400)
        .json({ error: "Product title, price, and an uploaded R2 / HTTPS image URL are required." });
    }
    await db.collection("investmentPlans").doc(id).set(payload, { merge: true });

    if (req.body.notifyGroup !== false) {
      const discountPct =
        payload.mrp > payload.amount ? Math.round(((payload.mrp - payload.amount) / payload.mrp) * 100) : 0;
      await notifyTelegramGroup(
        "notifyProducts",
        `${isNew ? "🪔 <b>New Diwali Product Added!</b>" : "✏️ <b>Product Updated</b>"}\n\n<b>${escHtml(
          payload.title
        )}</b>\n🏷️ Category: ${escHtml(payload.category)}\n💰 Price: <b>₹${payload.amount.toLocaleString("en-IN")}</b>${
          discountPct > 0 ? ` <s>₹${payload.mrp.toLocaleString("en-IN")}</s> (${discountPct}% OFF)` : ""
        }\n📝 ${escHtml(payload.description.slice(0, 260))}\n🆔 ID: <code>${escHtml(id)}</code>`,
        { photoUrl: payload.imageUrl, req }
      );
    }
    res.json({ ok: true, id, product: { id, ...payload } });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to save product." });
  }
}
app.post("/api/admin/plan", guardAdmin, handleSaveProduct);
app.post("/api/admin/product", guardAdmin, handleSaveProduct);

app.post("/api/admin/delete-plan", guardAdmin, async (req, res) => {
  try {
    const id = clean(req.body.id, 80);
    if (!id) return res.status(400).json({ error: "Product id required." });
    const snap = await db.collection("investmentPlans").doc(id).get();
    const title = snap.exists ? snap.data().title || id : id;
    await db.collection("investmentPlans").doc(id).delete();
    await notifyTelegramGroup(
      "notifyProducts",
      `🗑️ <b>Product Removed from Store</b>\n📦 ${escHtml(title)}\n🆔 ID: <code>${escHtml(id)}</code>`,
      { req }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/product/post-telegram", guardAdmin, async (req, res) => {
  try {
    const id = clean(req.body.id, 80);
    const snap = await db.collection("investmentPlans").doc(id).get();
    if (!snap.exists) return res.status(404).json({ error: "Product not found." });
    const p = snap.data();
    const discountPct = p.mrp > p.amount ? Math.round(((p.mrp - p.amount) / p.mrp) * 100) : 0;
    const ok = await notifyTelegramGroup(
      "broadcast",
      `🔥 <b>DIWALI FLASH DEAL!</b>\n\n🪔 <b>${escHtml(p.title)}</b>\n🏷️ ${escHtml(
        p.category || "Deals"
      )}\n💰 Offer Price: <b>₹${money(p.amount).toLocaleString("en-IN")}</b>${
        discountPct > 0 ? ` <s>₹${money(p.mrp).toLocaleString("en-IN")}</s> (${discountPct}% OFF)` : ""
      }\n\n${escHtml(clean(p.description, 320))}`,
      { photoUrl: p.imageUrl, req }
    );
    if (!ok) return res.status(400).json({ error: "Telegram bot or group ID is not configured." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin Telegram Management
app.post("/api/admin/telegram/settings", guardAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const payload = {
      notifyOrders: b.notifyOrders !== false,
      notifyProducts: b.notifyProducts !== false,
      notifySignups: b.notifySignups !== false,
      notifyDeposits: b.notifyDeposits !== false,
      notifyWithdrawals: b.notifyWithdrawals !== false,
      notifySettings: b.notifySettings !== false,
      groupIdOverride: clean(b.groupIdOverride, 80),
      updatedAt: FieldValue.serverTimestamp(),
    };
    await db.collection("settings").doc("telegram").set(payload, { merge: true });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/setup", guardAdmin, async (req, res) => {
  try {
    const env = getTelegramEnv();
    if (!env.token) return res.status(400).json({ error: "TELEGRAM_BOT_TOKEN is missing in environment." });
    const proto = req.headers["x-forwarded-proto"] || "https";
    const fallbackUrl = `${proto}://${req.headers.host}/api/telegram/webhook`;
    const webhookUrl = clean(req.body.webhookUrl, 400) || fallbackUrl;
    const params = {
      url: webhookUrl,
      allowed_updates: ["message", "callback_query"],
    };
    if (env.webhookSecret) params.secret_token = env.webhookSecret;
    await tgApi("setWebhook", params);
    await tgApi("setMyCommands", {
      commands: [
        { command: "help", description: "Show all store admin commands" },
        { command: "products", description: "List & manage products" },
        { command: "stats", description: "Live store dashboard stats" },
        { command: "orders", description: "View recent customer orders" },
        { command: "withdrawals", description: "Approve/reject pending payouts" },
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
      `✅ <b>Qikly Diwali Store Bot Connected!</b>\n🪔 Live site notifications & Telegram admin controls are active.`,
      { req }
    );
    if (!ok) return res.status(400).json({ error: "Failed to send message. Check TELEGRAM_BOT_TOKEN & TELEGRAM_GROUP_ID." });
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
    if (!ok) return res.status(400).json({ error: "Unable to post to Telegram group. Check bot settings." });
    res.json({ ok: true, photoUrl });
  } catch (e) {
    res.status(500).json({ error: e.message || "Broadcast failed." });
  }
});

// Admin User & Withdrawal Actions
app.post("/api/admin/user/adjust-balance", guardAdmin, async (req, res) => {
  try {
    const uid = clean(req.body.uid, 120);
    const delta = money(req.body.amount);
    const direction = String(req.body.direction || "add") === "subtract" ? "subtract" : "add";
    if (!uid || delta <= 0) return res.status(400).json({ error: "Valid user and amount required." });
    await ensureWalletBuckets(uid);
    const signed = direction === "add" ? delta : -delta;
    await db.runTransaction(async (t) => {
      const wr = db.collection("wallets").doc(uid);
      const ws = await t.get(wr);
      const wd = ws.exists ? ws.data() : {};
      const bal = money(wd.balance);
      let nd = money(wd.depositBalance);
      let nb = money(wd.bonusBalance);
      let ne = money(wd.earningsBalance);
      if (bal + signed < 0) throw new Error("Balance cannot go below zero.");
      if (signed >= 0) nd += signed;
      else {
        let need = -signed;
        const a = Math.min(nd, need);
        nd -= a;
        need -= a;
        const b = Math.min(nb, need);
        nb -= b;
        need -= b;
        const c = Math.min(ne, need);
        ne -= c;
        need -= c;
        if (need > 0) throw new Error("Not enough balance to subtract that amount.");
      }
      t.set(
        wr,
        {
          uid,
          balance: bal + signed,
          depositBalance: nd,
          bonusBalance: nb,
          earningsBalance: ne,
          balanceSourceVersion: 2,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      t.set(db.collection("transactions").doc(), {
        uid,
        type: "admin_adjustment",
        amount: signed,
        status: "completed",
        title: direction === "add" ? "Admin balance credit" : "Admin balance debit",
        description: "Manual wallet adjustment by admin.",
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    res.json({ ok: true, balance: await getWallet(uid) });
  } catch (e) {
    res.status(400).json({ error: e.message || "Unable to adjust balance." });
  }
});

app.post("/api/admin/withdrawal/action", guardAdmin, async (req, res) => {
  try {
    const id = clean(req.body.id, 120);
    const action = String(req.body.action || "");
    if (!id || !["approve", "reject"].includes(action))
      return res.status(400).json({ error: "Invalid withdrawal action." });
    const w = await processWithdrawalAction(id, action);
    await notifyTelegramGroup(
      "notifyWithdrawals",
      `${action === "approve" ? "✅ <b>Withdrawal Approved</b>" : "❌ <b>Withdrawal Rejected</b>"}\n💰 Amount: <b>₹${money(
        w?.amount
      ).toLocaleString("en-IN")}</b>\n🏦 UPI: <code>${escHtml(w?.upiId || "—")}</code>`,
      { req }
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message || "Unable to process withdrawal." });
  }
});

app.post("/api/admin/user/update-upi", guardAdmin, async (req, res) => {
  try {
    const uid = clean(req.body.uid, 120);
    const upiId = clean(req.body.upiId, 120);
    if (!uid) return res.status(400).json({ error: "User id required." });
    if (upiId && !/^[^\s@]+@[^\s@]+$/i.test(upiId))
      return res.status(400).json({ error: "Enter a valid UPI ID." });
    await db.collection("users").doc(uid).set({ upiId, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    res.json({ ok: true, upiId });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to update UPI ID." });
  }
});

app.post("/api/admin/user/toggle", guardAdmin, async (req, res) => {
  try {
    const uid = clean(req.body.uid, 120);
    const active = req.body.active !== false;
    if (!uid) return res.status(400).json({ error: "User id required." });
    await db.collection("users").doc(uid).set({ active, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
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
    const env = getTelegramEnv();
    if (env.webhookSecret) {
      const got = String(req.headers["x-telegram-bot-api-secret-token"] || "");
      if (!timingSafeEqualText(got, env.webhookSecret)) {
        return res.status(403).json({ error: "Invalid webhook secret." });
      }
    }
    const update = req.body || {};

    // 1. Handle Inline Keyboard Callbacks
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
        const snap = await db.collection("investmentPlans").doc(pid).get();
        const title = snap.exists ? snap.data().title : pid;
        await db.collection("investmentPlans").doc(pid).delete();
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: `Deleted ${title}` });
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `🗑️ Product deleted: <b>${escHtml(title)}</b> (<code>${escHtml(pid)}</code>)`,
          parse_mode: "HTML",
        });
        await notifyTelegramGroup(
          "notifyProducts",
          `🗑️ <b>Product Removed via Telegram Bot</b>\n📦 ${escHtml(title)}`,
          { req }
        );
      } else if (data.startsWith("tog_prod:")) {
        const pid = data.slice(9);
        const snap = await db.collection("investmentPlans").doc(pid).get();
        if (snap.exists) {
          const nextActive = snap.data().active === false;
          await snap.ref.set({ active: nextActive, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
          await tgApi("answerCallbackQuery", {
            callback_query_id: cq.id,
            text: nextActive ? "Product is now Visible" : "Product is now Hidden",
          });
          await tgApi("sendMessage", {
            chat_id: chatId,
            text: `${nextActive ? "👁️ Visible" : "🙈 Hidden"}: <b>${escHtml(snap.data().title)}</b>`,
            parse_mode: "HTML",
          });
        }
      } else if (data.startsWith("post_prod:")) {
        const pid = data.slice(10);
        const snap = await db.collection("investmentPlans").doc(pid).get();
        if (snap.exists) {
          const p = snap.data();
          await notifyTelegramGroup(
            "broadcast",
            `🔥 <b>DIWALI DEAL ALERT!</b>\n\n🪔 <b>${escHtml(p.title)}</b>\n💰 Price: <b>₹${money(
              p.amount
            ).toLocaleString("en-IN")}</b>\n🏷️ ${escHtml(p.category || "Deals")}\n\n${escHtml(
              clean(p.description, 320)
            )}`,
            { photoUrl: p.imageUrl, req }
          );
          await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Posted to group!" });
        }
      } else if (data.startsWith("wd_approve:") || data.startsWith("wd_reject:")) {
        const action = data.startsWith("wd_approve:") ? "approve" : "reject";
        const wid = data.split(":")[1];
        try {
          const w = await processWithdrawalAction(wid, action);
          await tgApi("answerCallbackQuery", {
            callback_query_id: cq.id,
            text: action === "approve" ? "✅ Withdrawal Approved" : "❌ Withdrawal Rejected",
          });
          await tgApi("sendMessage", {
            chat_id: chatId,
            text: `${action === "approve" ? "✅ Approved" : "❌ Rejected"} withdrawal <code>${escHtml(
              wid
            )}</code> (₹${money(w?.amount).toLocaleString("en-IN")} to ${escHtml(w?.upiId || "—")})`,
            parse_mode: "HTML",
          });
        } catch (err) {
          await tgApi("answerCallbackQuery", {
            callback_query_id: cq.id,
            text: err.message.slice(0, 180),
            show_alert: true,
          });
        }
      } else if (data === "cmd:stats") {
        await handleTelegramStats(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
      } else if (data === "cmd:products") {
        await handleTelegramProducts(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
      } else if (data === "cmd:withdrawals") {
        await handleTelegramWithdrawals(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
      } else if (data === "cmd:orders") {
        await handleTelegramOrders(chatId);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id });
      }
      return res.json({ ok: true });
    }

    // 2. Handle Messages (Text & Photo Captions)
    const msg = update.message;
    if (!msg) return res.json({ ok: true });
    const chatId = msg.chat?.id;
    const fromId = msg.from?.id;
    const rawText = clean(msg.text || msg.caption || "", 3500);
    if (!rawText.startsWith("/")) return res.json({ ok: true });

    const [rawCmd, ...restParts] = rawText.split(/\s+/);
    const cmd = rawCmd.split("@")[0].toLowerCase();
    const argText = rawText.slice(rawCmd.length).trim();

    // /myid works for everyone so setup is effortless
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
        text: `⛔ You are not authorized as store admin.\nAdd your User ID <code>${fromId}</code> to <code>TELEGRAM_ADMIN_IDS</code> in Vercel.`,
        parse_mode: "HTML",
      });
      return res.json({ ok: true });
    }

    if (cmd === "/start" || cmd === "/help") {
      await tgApi("sendMessage", {
        chat_id: chatId,
        text:
          `🪔 <b>Qikly Diwali Store — Telegram Admin Bot</b>\n\n` +
          `<b>📦 Add Product (with Photo → R2):</b>\n` +
          `Send a photo with caption:\n<code>/addproduct Title | Price | Category | Description</code>\n` +
          `Or optional MRP: <code>/addproduct Title | Price | Category | Description | MRP</code>\n\n` +
          `<b>🛠️ Manage Products:</b>\n` +
          `/products — List products with Delete / Hide / Post buttons\n` +
          `/delproduct &lt;id&gt; — Delete product\n` +
          `/editprice &lt;id&gt; &lt;price&gt; — Change price\n` +
          `/toggleproduct &lt;id&gt; — Hide/Show product\n\n` +
          `<b>📢 Group & Site Controls:</b>\n` +
          `/broadcast &lt;msg&gt; — Post to Telegram group (supports photo!)\n` +
          `/setbanner Title | Subtitle — Update Diwali hero banner\n` +
          `/setmarquee Text — Update top sale ticker\n` +
          `/stats — Live store metrics\n` +
          `/orders — Recent customer orders\n` +
          `/withdrawals — Approve/reject payouts`,
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "📊 Store Stats", callback_data: "cmd:stats" },
              { text: "📦 Products", callback_data: "cmd:products" },
            ],
            [
              { text: "🛍️ Recent Orders", callback_data: "cmd:orders" },
              { text: "💸 Withdrawals", callback_data: "cmd:withdrawals" },
            ],
          ],
        },
      });
    } else if (cmd === "/stats") {
      await handleTelegramStats(chatId);
    } else if (cmd === "/products") {
      await handleTelegramProducts(chatId);
    } else if (cmd === "/orders") {
      await handleTelegramOrders(chatId);
    } else if (cmd === "/withdrawals") {
      await handleTelegramWithdrawals(chatId);
    } else if (cmd === "/addproduct") {
      const parts = argText.split("|").map((s) => s.trim());
      if (parts.length < 2) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "⚠️ Format:\nSend a photo with caption:\n<code>/addproduct Title | Price | Category | Description | MRP</code>\n\nOr without photo:\n<code>/addproduct Title | Price | Category | ImageURL | Description</code>",
          parse_mode: "HTML",
        });
        return res.json({ ok: true });
      }
      let imageUrl = "";
      let title = parts[0];
      let amount = money(parts[1]);
      let category = parts[2] || "Deals";
      let description = "";
      let mrp = 0;

      if (msg.photo && msg.photo.length) {
        const uploaded = await downloadTelegramPhotoToR2(msg.photo);
        imageUrl = uploaded.url;
        description = parts[3] || "Exclusive Diwali festive deal.";
        mrp = money(parts[4] || 0);
      } else if (parts[3] && isValidMediaUrl(parts[3])) {
        imageUrl = parts[3];
        description = parts[4] || "Exclusive Diwali festive deal.";
        mrp = money(parts[5] || 0);
      } else {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "⚠️ Attach a product photo (auto-uploads to Cloudflare R2) OR pass a valid image URL as the 4th field.",
          parse_mode: "HTML",
        });
        return res.json({ ok: true });
      }

      if (!title || amount <= 0) {
        await tgApi("sendMessage", { chat_id: chatId, text: "⚠️ Valid product title and price (>0) are required." });
        return res.json({ ok: true });
      }

      const id = `prod_${Date.now()}`;
      const payload = {
        title: clean(title, 160),
        amount,
        mrp: mrp > amount ? mrp : 0,
        category: clean(category, 60),
        badge: "DIWALI DEAL",
        days: 1,
        dailyIncrease: 1,
        stock: 50,
        deliveryText: "Free Diwali Express Delivery",
        imageUrl,
        description: clean(description, 1200),
        active: true,
        sortOrder: Date.now(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      await db.collection("investmentPlans").doc(id).set(payload);

      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `✅ <b>Product Added & Saved to R2!</b>\n🪔 ${escHtml(payload.title)}\n💰 ₹${amount.toLocaleString(
          "en-IN"
        )}\n🏷️ ${escHtml(payload.category)}\n🆔 <code>${id}</code>`,
        parse_mode: "HTML",
      });

      await notifyTelegramGroup(
        "notifyProducts",
        `🪔 <b>New Diwali Product Live!</b>\n\n<b>${escHtml(payload.title)}</b>\n🏷️ ${escHtml(
          payload.category
        )}\n💰 Price: <b>₹${amount.toLocaleString("en-IN")}</b>${
          payload.mrp > amount ? ` <s>₹${payload.mrp.toLocaleString("en-IN")}</s>` : ""
        }\n📝 ${escHtml(payload.description)}`,
        { photoUrl: imageUrl, req }
      );
    } else if (cmd === "/delproduct") {
      const id = clean(argText, 80);
      if (!id) {
        await tgApi("sendMessage", { chat_id: chatId, text: "Usage: <code>/delproduct product_id</code>", parse_mode: "HTML" });
      } else {
        const snap = await db.collection("investmentPlans").doc(id).get();
        const title = snap.exists ? snap.data().title : id;
        await db.collection("investmentPlans").doc(id).delete();
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `🗑️ Deleted product: <b>${escHtml(title)}</b> (<code>${escHtml(id)}</code>)`,
          parse_mode: "HTML",
        });
        await notifyTelegramGroup("notifyProducts", `🗑️ <b>Product Deleted</b>\n📦 ${escHtml(title)}`, { req });
      }
    } else if (cmd === "/editprice") {
      const [id, newPriceRaw] = argText.split(/\s+/);
      const newPrice = money(newPriceRaw);
      if (!id || newPrice <= 0) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/editprice product_id 999</code>",
          parse_mode: "HTML",
        });
      } else {
        const ref = db.collection("investmentPlans").doc(id);
        const snap = await ref.get();
        if (!snap.exists) {
          await tgApi("sendMessage", { chat_id: chatId, text: "❌ Product not found." });
        } else {
          await ref.set({ amount: newPrice, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
          await tgApi("sendMessage", {
            chat_id: chatId,
            text: `✅ Updated price for <b>${escHtml(snap.data().title)}</b> to <b>₹${newPrice.toLocaleString("en-IN")}</b>`,
            parse_mode: "HTML",
          });
          await notifyTelegramGroup(
            "notifyProducts",
            `💥 <b>Price Drop / Update!</b>\n🪔 <b>${escHtml(snap.data().title)}</b>\n💰 New Price: <b>₹${newPrice.toLocaleString(
              "en-IN"
            )}</b>`,
            { photoUrl: snap.data().imageUrl, req }
          );
        }
      }
    } else if (cmd === "/toggleproduct") {
      const id = clean(argText, 80);
      const ref = db.collection("investmentPlans").doc(id);
      const snap = await ref.get();
      if (!snap.exists) {
        await tgApi("sendMessage", { chat_id: chatId, text: "❌ Product not found." });
      } else {
        const nextActive = snap.data().active === false;
        await ref.set({ active: nextActive, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `${nextActive ? "👁️ Visible" : "🙈 Hidden"}: <b>${escHtml(snap.data().title)}</b>`,
          parse_mode: "HTML",
        });
      }
    } else if (cmd === "/broadcast") {
      if (!argText) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/broadcast Diwali Flash Sale starts now!</code> (attach a photo if you want!)",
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
          text: ok ? "✅ Broadcast sent to Telegram group!" : "⚠️ Could not send broadcast. Check TELEGRAM_GROUP_ID.",
        });
      }
    } else if (cmd === "/setbanner") {
      const [heroTitle, heroText] = argText.split("|").map((x) => x.trim());
      if (!heroTitle) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/setbanner Diwali Mega Sale | Up to 60% off on festive gifts</code>",
          parse_mode: "HTML",
        });
      } else {
        const patch = { heroTitle: clean(heroTitle, 240) };
        if (heroText) patch.heroText = clean(heroText, 1800);
        await db.collection("settings").doc("main").set(patch, { merge: true });
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `✅ Hero banner updated live!\n🪔 <b>${escHtml(patch.heroTitle)}</b>`,
          parse_mode: "HTML",
        });
        await notifyTelegramGroup(
          "notifySettings",
          `🪔 <b>Store Banner Updated</b>\n<b>${escHtml(patch.heroTitle)}</b>${
            patch.heroText ? `\n${escHtml(patch.heroText)}` : ""
          }`,
          { req }
        );
      }
    } else if (cmd === "/setmarquee") {
      if (!argText) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: "Usage: <code>/setmarquee 🪔 Diwali Sale Live • Free Delivery Today!</code>",
          parse_mode: "HTML",
        });
      } else {
        await db.collection("settings").doc("main").set({ marqueeText: clean(argText, 700) }, { merge: true });
        await tgApi("sendMessage", { chat_id: chatId, text: "✅ Top announcement ticker updated live!" });
      }
    }

    res.json({ ok: true });
  } catch (e) {
    res.status(200).json({ ok: false, error: e.message });
  }
});

async function handleTelegramStats(chatId) {
  const [users, plans, orders, withdrawals, transactions] = await Promise.all([
    listCollection("users"),
    listCollection("investmentPlans"),
    listCollection("investments"),
    listCollection("withdrawals"),
    listCollection("transactions"),
  ]);
  const deposits = transactions
    .filter((t) => t.type === "deposit" && t.status === "completed")
    .reduce((s, x) => s + money(x.amount), 0);
  const pendingW = withdrawals.filter((w) => w.status === "pending");
  const ordersVal = orders.reduce((s, x) => s + money(x.amount), 0);
  await tgApi("sendMessage", {
    chat_id: chatId,
    text:
      `📊 <b>Qikly Diwali Store — Live Stats</b>\n\n` +
      `👥 Total Customers: <b>${users.length}</b>\n` +
      `📦 Products: <b>${plans.length || defaultInvestmentPlans.length}</b>\n` +
      `🛍️ Total Orders: <b>${orders.length}</b> (₹${ordersVal.toLocaleString("en-IN")})\n` +
      `💳 Total Deposits: <b>₹${deposits.toLocaleString("en-IN")}</b>\n` +
      `💸 Pending Withdrawals: <b>${pendingW.length}</b> (₹${pendingW
        .reduce((s, x) => s + money(x.amount), 0)
        .toLocaleString("en-IN")})`,
    parse_mode: "HTML",
  });
}

async function handleTelegramProducts(chatId) {
  const rows = await listCollection("investmentPlans");
  if (!rows.length) {
    await tgApi("sendMessage", {
      chat_id: chatId,
      text: "📦 No custom products in database yet. Send a photo with <code>/addproduct Title | Price | Category | Desc</code> to add one!",
      parse_mode: "HTML",
    });
    return;
  }
  const sorted = rows.sort((a, b) => num(b.sortOrder || 0) - num(a.sortOrder || 0)).slice(0, 10);
  for (const p of sorted) {
    await tgApi("sendMessage", {
      chat_id: chatId,
      text: `🪔 <b>${escHtml(p.title)}</b>\n💰 ₹${money(p.amount).toLocaleString("en-IN")} • ${escHtml(
        p.category || "Deals"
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
  const rows = (await listCollection("investments"))
    .sort((a, b) => dateMs(b.createdAt) - dateMs(a.createdAt))
    .slice(0, 8);
  if (!rows.length) {
    await tgApi("sendMessage", { chat_id: chatId, text: "🛍️ No orders placed yet." });
    return;
  }
  const lines = rows.map(
    (o, i) =>
      `${i + 1}. <b>${escHtml(o.planTitle || "Product")}</b> — ₹${money(o.amount).toLocaleString("en-IN")} (${escHtml(
        o.status || "active"
      )})`
  );
  await tgApi("sendMessage", {
    chat_id: chatId,
    text: `🛍️ <b>Latest Orders</b>\n\n${lines.join("\n")}`,
    parse_mode: "HTML",
  });
}

async function handleTelegramWithdrawals(chatId) {
  const rows = (await listCollection("withdrawals"))
    .filter((w) => w.status === "pending")
    .sort((a, b) => dateMs(b.requestedAt) - dateMs(a.requestedAt))
    .slice(0, 6);
  if (!rows.length) {
    await tgApi("sendMessage", { chat_id: chatId, text: "✅ No pending withdrawal requests." });
    return;
  }
  for (const w of rows) {
    await tgApi("sendMessage", {
      chat_id: chatId,
      text: `💸 <b>Pending Payout</b>\n💰 ₹${money(w.amount).toLocaleString("en-IN")}\n🏦 UPI: <code>${escHtml(
        w.upiId
      )}</code>\n🆔 <code>${escHtml(w.id)}</code>`,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ Approve", callback_data: `wd_approve:${w.id}` },
            { text: "❌ Reject", callback_data: `wd_reject:${w.id}` },
          ],
        ],
      },
    });
  }
}

// ============================================================================
// LEGACY AI COMPATIBILITY LAYER
// ============================================================================
app.get("/api/ai/public/data", async (req, res) => {
  try {
    res.json({ gurus: await getAiGurus(), plans: await getAiPlans() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    firebaseConfigured: !!process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    razorpayConfigured: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
    r2Configured: getR2Config().configured,
    telegramConfigured: !!getTelegramEnv().token,
    geminiConfigured: !!process.env.GEMINI_API_KEY,
  })
);

module.exports = app;
