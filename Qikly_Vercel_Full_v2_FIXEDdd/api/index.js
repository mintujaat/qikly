const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");
const { createClient } = require("@supabase/supabase-js");
const { promisify } = require("util");
const { defaults, defaultCategories, defaultProducts, defaultCoupons } = require("./lib/defaults");
const { getR2Config, r2SignedFetch, parseBase64Image, uploadBufferToR2 } = require("./lib/r2");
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
  if (!supabase) throw new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY.");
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

const clean = (v, max = 5000) => String(v ?? "").trim().slice(0, max);
const cleanEmail = (v) => clean(v, 180).toLowerCase();
const money = (v) => Math.round(Number(v) || 0);
const isValidMediaUrl = (v) => /^(https?:\/\/|\/api\/media\/)/i.test(String(v || "").trim());

// Simple in-memory rate limiter for auth & checkout endpoints
const rateBuckets = new Map();
function rateLimit(limit = 30, windowMs = 60000) {
  return (req, res, next) => {
    const ip = String(req.headers["x-forwarded-for"] || req.ip || "local").split(",")[0].trim();
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > entry.resetAt) {
      entry.count = 0;
      entry.resetAt = now + windowMs;
    }
    entry.count += 1;
    rateBuckets.set(key, entry);
    if (entry.count > limit) {
      return res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
    }
    next();
  };
}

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

// ============================================================================
// ROW MAPPERS
// ============================================================================
function mapProduct(r) {
  if (!r) return null;
  return {
    id: r.id,
    title: r.title,
    slug: r.slug || r.id,
    sku: r.sku || "",
    brand: r.brand || "Qikly",
    categoryId: r.category_id || "",
    category: r.category || "Deals",
    subcategory: r.subcategory || "",
    badge: r.badge || "TRENDING",
    amount: money(r.amount),
    mrp: money(r.mrp),
    stock: money(r.stock),
    lowStockThreshold: money(r.low_stock_threshold ?? 5),
    deliveryText: r.delivery_text || "Free Express Delivery",
    imageUrl: r.image_url,
    gallery: Array.isArray(r.gallery) && r.gallery.length ? r.gallery : [r.image_url],
    description: r.description || "",
    highlights: Array.isArray(r.highlights) ? r.highlights : [],
    specifications: Array.isArray(r.specifications) ? r.specifications : [],
    variants: r.variants || { sizes: [], colors: [] },
    tags: Array.isArray(r.tags) ? r.tags : [],
    isFeatured: !!r.is_featured,
    isTrending: !!r.is_trending,
    isBestseller: !!r.is_bestseller,
    isNewArrival: r.is_new_arrival !== false,
    avgRating: Number(r.avg_rating || 4.5),
    reviewCount: money(r.review_count || 0),
    active: r.active !== false,
    sortOrder: Number(r.sort_order || 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapCategory(r) {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    parentId: r.parent_id || "",
    imageUrl: r.image_url || "",
    description: r.description || "",
    sortOrder: money(r.sort_order),
    active: r.active !== false,
  };
}

function mapUser(r) {
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone || "",
    profileImage: r.profile_image || "",
    referralCode: r.referral_code || "",
    authProvider: r.auth_provider || "email",
    emailVerified: !!r.email_verified,
    role: r.role || "customer",
    active: r.active !== false,
    createdAt: r.created_at,
  };
}

function mapOrder(r, items = []) {
  return {
    id: r.id,
    orderNumber: r.order_number,
    uid: r.uid || "",
    guestEmail: r.guest_email || "",
    guestName: r.guest_name || "",
    guestPhone: r.guest_phone || "",
    address: r.address_snapshot || {},
    shippingMethod: r.shipping_method || "standard",
    paymentMethod: r.payment_method || "razorpay",
    paymentStatus: r.payment_status || "pending",
    razorpayOrderId: r.razorpay_order_id || "",
    razorpayPaymentId: r.razorpay_payment_id || "",
    subtotal: money(r.subtotal),
    discountAmount: money(r.discount_amount),
    couponCode: r.coupon_code || "",
    shippingFee: money(r.shipping_fee),
    taxAmount: money(r.tax_amount),
    totalAmount: money(r.total_amount),
    orderStatus: r.order_status || "Order Placed",
    trackingNumber: r.tracking_number || "",
    courierName: r.courier_name || "",
    timeline: Array.isArray(r.timeline) ? r.timeline : [],
    cancelReason: r.cancel_reason || "",
    items: items.map((it) => ({
      id: it.id,
      productId: it.product_id,
      productTitle: it.product_title,
      imageUrl: it.image_url,
      sku: it.sku,
      variantLabel: [it.size, it.color].filter(Boolean).join(" / "),
      size: it.size || "",
      color: it.color || "",
      unitPrice: money(it.unit_price),
      qty: money(it.qty),
      lineTotal: money(it.line_total),
    })),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ============================================================================
// DB HELPERS
// ============================================================================
async function getConfigDoc(key, fallback) {
  const db = requireDb();
  const { data } = await db.from("app_config").select("value").eq("key", key).maybeSingle();
  if (!data?.value) return fallback;
  if (Array.isArray(fallback)) return Array.isArray(data.value) ? data.value : fallback;
  return { ...fallback, ...data.value };
}

async function setConfigDoc(key, value) {
  const db = requireDb();
  const { error } = await db
    .from("app_config")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

async function addAuditLog(actor, action, target = "", details = {}) {
  try {
    const db = requireDb();
    await db.from("audit_logs").insert({
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      actor,
      action,
      target,
      details,
    });
  } catch {}
}

async function createNotification(uid, type, title, message, meta = {}) {
  if (!uid) return;
  try {
    const db = requireDb();
    await db.from("notifications").insert({
      id: `ntf_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      uid,
      type,
      title,
      message,
      meta,
    });
  } catch {}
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
  return data.map(mapProduct);
}

async function getAllProducts() {
  const db = requireDb();
  const { data, error } = await db.from("products").select("*").order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return data && data.length ? data.map(mapProduct) : defaultProducts;
}

async function getActiveCategories() {
  const db = requireDb();
  const { data, error } = await db
    .from("categories")
    .select("*")
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return data && data.length ? data.map(mapCategory) : defaultCategories;
}

async function currentUser(req) {
  const uid = verifyToken(parseCookies(req)[SESSION_COOKIE], "user", SESSION_SECRET);
  if (!uid) return null;
  const db = requireDb();
  const { data } = await db.from("users").select("*").eq("id", uid).maybeSingle();
  if (!data || data.active === false) return null;
  return mapUser(data);
}

const guardAdmin = (req, res, next) =>
  isAdmin(req) ? next() : res.status(401).json({ error: "Admin authentication required." });

async function guardUser(req, res, next) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: "Please login to continue." });
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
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

// ============================================================================
// SERVER-SIDE CHECKOUT PRICING, COUPON & STOCK VALIDATOR
// ============================================================================
async function computeServerCheckout({ items, couponCode, shippingMethod = "standard", uid = "" }) {
  if (!Array.isArray(items) || !items.length) {
    throw new Error("Your cart is empty.");
  }
  const [products, settings] = await Promise.all([
    getActiveProducts(),
    getConfigDoc("settings", defaults.settings),
  ]);
  const productMap = new Map(products.map((p) => [p.id, p]));

  const verifiedItems = [];
  let subtotal = 0;

  for (const raw of items) {
    const pid = clean(raw.productId || raw.id, 80);
    const qty = Math.max(1, Math.min(20, money(raw.qty || 1)));
    const p = productMap.get(pid);
    if (!p) throw new Error(`Product "${pid}" is no longer available.`);
    if (p.stock < qty) {
      throw new Error(
        p.stock <= 0 ? `"${p.title}" is currently out of stock.` : `Only ${p.stock} units left for "${p.title}".`
      );
    }
    const size = clean(raw.size, 40);
    const color = clean(raw.color, 40);
    if (p.variants?.sizes?.length && size && !p.variants.sizes.includes(size)) {
      throw new Error(`Invalid size "${size}" for ${p.title}.`);
    }
    if (p.variants?.colors?.length && color && !p.variants.colors.includes(color)) {
      throw new Error(`Invalid color "${color}" for ${p.title}.`);
    }
    const lineTotal = p.amount * qty;
    subtotal += lineTotal;
    verifiedItems.push({
      product: p,
      productId: p.id,
      productTitle: p.title,
      imageUrl: p.imageUrl,
      sku: p.sku || p.id,
      size: size || p.variants?.sizes?.[0] || "",
      color: color || p.variants?.colors?.[0] || "",
      unitPrice: p.amount,
      qty,
      lineTotal,
    });
  }

  let discountAmount = 0;
  let appliedCoupon = null;
  let freeShippingByCoupon = false;
  const code = clean(couponCode, 40).toUpperCase();

  if (code) {
    const db = requireDb();
    let { data: c } = await db.from("coupons").select("*").eq("code", code).maybeSingle();
    if (!c) c = defaultCoupons.find((x) => x.code === code) || null;
    if (!c || c.active === false) throw new Error(`Coupon "${code}" is invalid or inactive.`);

    const now = Date.now();
    if (c.starts_at && new Date(c.starts_at).getTime() > now) throw new Error("This coupon is not active yet.");
    if (c.expires_at && new Date(c.expires_at).getTime() < now) throw new Error("This coupon has expired.");
    if (money(c.min_cart) > subtotal) {
      throw new Error(`Minimum order value of ₹${money(c.min_cart)} required for ${code}.`);
    }
    if (money(c.usage_limit) > 0 && money(c.used_count) >= money(c.usage_limit)) {
      throw new Error("This coupon usage limit has been reached.");
    }
    if (uid && money(c.per_user_limit) > 0) {
      const { count } = await db
        .from("coupon_usage")
        .select("id", { count: "exact", head: true })
        .eq("code", code)
        .eq("uid", uid);
      if ((count || 0) >= money(c.per_user_limit)) {
        throw new Error("You have already used this coupon the maximum number of times.");
      }
    }
    if (c.first_order_only && uid) {
      const { count } = await db
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("uid", uid);
      if ((count || 0) > 0) throw new Error("This coupon is valid on first orders only.");
    }

    let eligibleBase = subtotal;
    if (c.category) {
      eligibleBase = verifiedItems
        .filter((i) => i.product.category.toLowerCase() === String(c.category).toLowerCase())
        .reduce((s, i) => s + i.lineTotal, 0);
      if (eligibleBase <= 0) throw new Error(`Coupon ${code} applies only to ${c.category}.`);
    }
    if (c.product_id) {
      eligibleBase = verifiedItems
        .filter((i) => i.productId === c.product_id)
        .reduce((s, i) => s + i.lineTotal, 0);
      if (eligibleBase <= 0) throw new Error(`Coupon ${code} does not apply to items in your bag.`);
    }

    if (c.type === "percent") {
      discountAmount = Math.round((eligibleBase * money(c.value)) / 100);
      if (money(c.max_discount) > 0) discountAmount = Math.min(discountAmount, money(c.max_discount));
    } else if (c.type === "fixed") {
      discountAmount = Math.min(eligibleBase, money(c.value));
    } else if (c.type === "free_shipping") {
      freeShippingByCoupon = true;
    }
    appliedCoupon = code;
  }

  const baseShipping =
    shippingMethod === "express"
      ? money(settings.expressShippingCharge ?? 99)
      : subtotal >= money(settings.freeShippingThreshold ?? 499)
      ? 0
      : money(settings.shippingCharge ?? 49);

  const shippingFee = freeShippingByCoupon ? 0 : baseShipping;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const gstRate = Math.max(0, Number(settings.gstPercent ?? 18));
  const taxAmount = settings.taxIncluded
    ? Math.round(discountedSubtotal - discountedSubtotal / (1 + gstRate / 100))
    : Math.round((discountedSubtotal * gstRate) / 100);

  const totalAmount = settings.taxIncluded
    ? discountedSubtotal + shippingFee
    : discountedSubtotal + taxAmount + shippingFee;

  return {
    items: verifiedItems,
    subtotal,
    discountAmount,
    couponCode: appliedCoupon || "",
    shippingFee,
    taxAmount,
    taxIncluded: !!settings.taxIncluded,
    gstPercent: gstRate,
    totalAmount,
  };
}

// ============================================================================
// CLOUDFLARE R2 MEDIA PROXY
// ============================================================================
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
// SEO: SITEMAP & ROBOTS
// ============================================================================
app.get("/api/robots.txt", (req, res) => {
  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers.host || "qikly.shop";
  res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${proto}://${host}/sitemap.xml\n`);
});

app.get("/api/sitemap.xml", async (req, res) => {
  try {
    const proto = req.headers["x-forwarded-proto"] || "https";
    const base = `${proto}://${req.headers.host || "qikly.shop"}`;
    const products = await getActiveProducts().catch(() => defaultProducts);
    const urls = [
      "/",
      "/products",
      "/categories",
      "/about",
      "/contact",
      "/faq",
      "/privacy",
      "/terms",
      "/refund-policy",
      "/shipping-policy",
      ...products.map((p) => `/product/${encodeURIComponent(p.id)}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${base}${u}</loc></url>`)
      .join("\n")}\n</urlset>`;
    res.type("application/xml").send(xml);
  } catch (e) {
    res.status(500).send("");
  }
});

// ============================================================================
// PUBLIC STOREFRONT ROUTES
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
    const [settings, banners, chatbot, products, categories] = await Promise.all([
      getConfigDoc("settings", defaults.settings),
      getConfigDoc("banners", defaults.banners),
      getConfigDoc("chatbot", defaults.chatbot),
      getActiveProducts(),
      getActiveCategories(),
    ]);
    res.json({
      settings,
      banners: Array.isArray(banners) ? banners.filter((b) => b.active !== false) : defaults.banners,
      categories,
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

app.get("/api/products", async (req, res) => {
  try {
    let rows = await getActiveProducts();
    const {
      q = "",
      category = "",
      brand = "",
      size = "",
      color = "",
      minPrice = "",
      maxPrice = "",
      minRating = "",
      minDiscount = "",
      inStock = "",
      sort = "featured",
      page = "1",
      limit = "16",
    } = req.query;

    if (q) {
      const term = String(q).toLowerCase();
      rows = rows.filter((p) =>
        `${p.title} ${p.description} ${p.brand} ${p.category} ${p.subcategory}`.toLowerCase().includes(term)
      );
    }
    if (category && category !== "All") {
      rows = rows.filter((p) => p.category.toLowerCase() === String(category).toLowerCase());
    }
    if (brand) {
      rows = rows.filter((p) => p.brand.toLowerCase() === String(brand).toLowerCase());
    }
    if (size) {
      rows = rows.filter((p) => (p.variants?.sizes || []).includes(String(size)));
    }
    if (color) {
      rows = rows.filter((p) => (p.variants?.colors || []).includes(String(color)));
    }
    if (minPrice !== "") rows = rows.filter((p) => p.amount >= Number(minPrice));
    if (maxPrice !== "") rows = rows.filter((p) => p.amount <= Number(maxPrice));
    if (minRating !== "") rows = rows.filter((p) => p.avgRating >= Number(minRating));
    if (minDiscount !== "") {
      rows = rows.filter((p) => {
        const d = p.mrp > p.amount ? Math.round(((p.mrp - p.amount) / p.mrp) * 100) : 0;
        return d >= Number(minDiscount);
      });
    }
    if (inStock === "true") rows = rows.filter((p) => p.stock > 0);

    if (sort === "low") rows.sort((a, b) => a.amount - b.amount);
    else if (sort === "high") rows.sort((a, b) => b.amount - a.amount);
    else if (sort === "rating") rows.sort((a, b) => b.avgRating - a.avgRating);
    else if (sort === "newest") rows.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    else if (sort === "popular") rows.sort((a, b) => b.reviewCount - a.reviewCount);

    const pNum = Math.max(1, parseInt(page, 10) || 1);
    const lim = Math.max(1, Math.min(48, parseInt(limit, 10) || 16));
    const total = rows.length;
    const paged = rows.slice((pNum - 1) * lim, pNum * lim);

    res.json({ products: paged, total, page: pNum, totalPages: Math.max(1, Math.ceil(total / lim)) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/products/:id", async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.params.id, 120);
    const all = await getActiveProducts();
    const product = all.find((p) => p.id === id || p.slug === id);
    if (!product) return res.status(404).json({ error: "Product not found." });

    const [revRes, qaRes] = await Promise.all([
      db
        .from("reviews")
        .select("*")
        .eq("product_id", product.id)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(50),
      db
        .from("product_questions")
        .select("*")
        .eq("product_id", product.id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    const related = all.filter((p) => p.id !== product.id && p.category === product.category).slice(0, 4);
    res.json({
      product,
      reviews: (revRes.data || []).map((r) => ({
        id: r.id,
        userName: r.user_name,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        images: r.images || [],
        verifiedPurchase: !!r.verified_purchase,
        createdAt: r.created_at,
      })),
      questions: (qaRes.data || []).map((q) => ({
        id: q.id,
        userName: q.user_name,
        question: q.question,
        answer: q.answer,
        answeredBy: q.answered_by,
        createdAt: q.created_at,
      })),
      related,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/pincode/:pin", async (req, res) => {
  try {
    const pin = clean(req.params.pin, 10);
    if (!/^\d{6}$/.test(pin)) return res.status(400).json({ error: "Enter a valid 6-digit Indian pincode." });
    const settings = await getConfigDoc("settings", defaults.settings);
    const allowList = String(settings.serviceablePincodes || "")
      .split(/[,\s]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    const serviceable = allowList.length === 0 || allowList.includes(pin);
    const estDate = new Date(Date.now() + 4 * 86400000).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    res.json({
      pincode: pin,
      serviceable,
      codAvailable: serviceable && settings.codEnabled !== false,
      estimatedDelivery: serviceable ? `Delivery by ${estDate}` : "Not serviceable yet",
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/coupons/validate", async (req, res) => {
  try {
    const user = await currentUser(req).catch(() => null);
    const summary = await computeServerCheckout({
      items: req.body.items || [],
      couponCode: req.body.code,
      shippingMethod: req.body.shippingMethod || "standard",
      uid: user?.id || "",
    });
    res.json({ ok: true, ...summary });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.post("/api/newsletter", async (req, res) => {
  try {
    const db = requireDb();
    const email = cleanEmail(req.body.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    await db.from("newsletter_subscribers").upsert({ email }, { onConflict: "email" });
    res.json({ ok: true, message: "Subscribed to exclusive deals & updates!" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/contact", rateLimit(10, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const name = clean(req.body.name, 100);
    const email = cleanEmail(req.body.email);
    const phone = clean(req.body.phone, 20);
    const subject = clean(req.body.subject, 160);
    const message = clean(req.body.message, 2500);
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
      return res.status(400).json({ error: "Please fill name, valid email, and message." });
    }
    await db.from("contact_messages").insert({
      id: `msg_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      name,
      email,
      phone,
      subject,
      message,
    });
    await notifyTelegramGroup(
      "broadcast",
      `📩 <b>New Contact Inquiry</b>\n👤 ${escHtml(name)} (${escHtml(email)})\n📝 ${escHtml(subject || "Support")}\n${escHtml(
        message.slice(0, 400)
      )}`,
      { req }
    );
    res.json({ ok: true, message: "Thank you! Our team will get back to you shortly." });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// AUTHENTICATION (Email/Password, Google Sign-In, Forgot/Reset Password)
// ============================================================================
app.post("/api/auth/signup", rateLimit(15, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const name = clean(req.body.name, 100);
    const email = cleanEmail(req.body.email);
    const phone = clean(req.body.phone, 20);
    const password = String(req.body.password || "");
    const referralCode = clean(req.body.referralCode, 40).toUpperCase();
    if (name.length < 2) return res.status(400).json({ error: "Name is required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email." });
    if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters." });

    const { data: existing } = await db.from("users").select("id").eq("email", email).maybeSingle();
    if (existing) return res.status(409).json({ error: "An account with this email already exists." });

    let referredBy = "";
    if (referralCode) {
      const { data: refU } = await db.from("users").select("id").eq("referral_code", referralCode).maybeSingle();
      if (refU) referredBy = refU.id;
    }

    const uid = `usr_${crypto.randomBytes(8).toString("hex")}`;
    const newReferralCode = await createUniqueReferralCode();
    const passwordHash = await hashPassword(password);

    const { data: inserted, error } = await db
      .from("users")
      .insert({
        id: uid,
        name,
        email,
        phone,
        password_hash: passwordHash,
        auth_provider: "email",
        referral_code: newReferralCode,
        referred_by: referredBy,
        role: "customer",
        active: true,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await createNotification(uid, "welcome", "Welcome to Qikly Shop!", "Your account has been created successfully.");
    setCookie(res, SESSION_COOKIE, createToken("user", uid, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    await notifyTelegramGroup(
      "notifySignups",
      `🆕 <b>New Customer Registered</b>\n👤 ${escHtml(name)}\n📧 ${escHtml(email)}`,
      { req }
    );
    res.json({ ok: true, user: mapUser(inserted) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to create account." });
  }
});

app.post("/api/auth/login", rateLimit(20, 60000), async (req, res) => {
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
    res.json({ ok: true, user: mapUser(user) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Login failed." });
  }
});

app.post("/api/auth/google", rateLimit(20, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const credential = clean(req.body.credential, 4000);
    const accessToken = clean(req.body.accessToken, 4000);
    let email = "";
    let name = "";
    let picture = "";
    let googleSub = "";

    if (credential) {
      const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      const info = await r.json().catch(() => ({}));
      if (!r.ok || !info.email) return res.status(401).json({ error: "Invalid Google sign-in token." });
      if (GOOGLE_CLIENT_ID && info.aud !== GOOGLE_CLIENT_ID) {
        return res.status(401).json({ error: "Google token audience mismatch." });
      }
      email = cleanEmail(info.email);
      name = clean(info.name || email.split("@")[0], 100);
      picture = clean(info.picture || "", 1200);
      googleSub = clean(info.sub || "", 120);
    } else if (accessToken && SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${accessToken}` },
      });
      const info = await r.json().catch(() => ({}));
      if (!r.ok || !info.email) return res.status(401).json({ error: "Invalid Google session." });
      email = cleanEmail(info.email);
      name = clean(info.user_metadata?.full_name || info.user_metadata?.name || email.split("@")[0], 100);
      picture = clean(info.user_metadata?.avatar_url || "", 1200);
      googleSub = clean(info.id || "", 120);
    } else {
      return res.status(400).json({ error: "Google credential is required." });
    }

    let { data: userRow } = await db.from("users").select("*").eq("email", email).maybeSingle();
    if (!userRow) {
      const uid = `usr_${crypto.randomBytes(8).toString("hex")}`;
      const newRef = await createUniqueReferralCode();
      const { data: inserted, error } = await db
        .from("users")
        .insert({
          id: uid,
          name,
          email,
          google_sub: googleSub,
          auth_provider: "google",
          email_verified: true,
          profile_image: picture,
          referral_code: newRef,
          role: "customer",
          active: true,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      userRow = inserted;
      await notifyTelegramGroup("notifySignups", `🆕 <b>Google Signup</b>\n👤 ${escHtml(name)}\n📧 ${escHtml(email)}`, { req });
    } else if (userRow.active === false) {
      return res.status(403).json({ error: "This account is disabled." });
    }

    setCookie(res, SESSION_COOKIE, createToken("user", userRow.id, 168, SESSION_SECRET), 7 * 24 * 60 * 60);
    res.json({ ok: true, user: mapUser(userRow) });
  } catch (e) {
    res.status(500).json({ error: e.message || "Google sign-in failed." });
  }
});

app.post("/api/auth/forgot-password", rateLimit(10, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const email = cleanEmail(req.body.email);
    const { data: user } = await db.from("users").select("id, email").eq("email", email).maybeSingle();
    if (!user) {
      return res.json({ ok: true, message: "If an account exists for that email, a reset token has been generated." });
    }
    const token = crypto.randomBytes(4).toString("hex").toUpperCase();
    await db.from("password_resets").insert({
      token,
      uid: user.id,
      email: user.email,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    });
    res.json({
      ok: true,
      message: "Reset code generated (valid for 30 minutes).",
      resetCodePreview: token,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/auth/reset-password", rateLimit(10, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const email = cleanEmail(req.body.email);
    const token = clean(req.body.token, 40).toUpperCase();
    const newPassword = String(req.body.newPassword || "");
    if (newPassword.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters." });

    const { data: row } = await db
      .from("password_resets")
      .select("*")
      .eq("token", token)
      .eq("email", email)
      .eq("used", false)
      .maybeSingle();

    if (!row || new Date(row.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: "Invalid or expired reset code." });
    }
    const passwordHash = await hashPassword(newPassword);
    await db.from("users").update({ password_hash: passwordHash, updated_at: new Date().toISOString() }).eq("id", row.uid);
    await db.from("password_resets").update({ used: true }).eq("token", token);
    res.json({ ok: true, message: "Password updated! You can now login." });
  } catch (e) {
    res.status(500).json({ error: e.message });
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
    res.json({ authenticated: true, user: u });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// USER PROFILE, CART SYNC, WISHLIST, ADDRESSES & NOTIFICATIONS
// ============================================================================
app.post("/api/user/profile", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const name = clean(req.body.name, 100);
    const phone = clean(req.body.phone, 20);
    if (name.length < 2) return res.status(400).json({ error: "Name is required." });
    const { data, error } = await db
      .from("users")
      .update({ name, phone, updated_at: new Date().toISOString() })
      .eq("id", req.user.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    res.json({ ok: true, user: mapUser(data) });
  } catch (e) {
    res.status(500).json({ error: e.message });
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
    await db.from("users").update({ profile_image: uploaded.url }).eq("id", req.user.id);
    res.json({ ok: true, profileImage: uploaded.url });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Cart Sync
app.get("/api/cart", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db.from("cart_items").select("*").eq("uid", req.user.id);
    res.json({
      items: (data || []).map((i) => ({
        productId: i.product_id,
        size: i.size || "",
        color: i.color || "",
        qty: money(i.qty || 1),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/cart", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const items = Array.isArray(req.body.items) ? req.body.items.slice(0, 50) : [];
    await db.from("cart_items").delete().eq("uid", req.user.id);
    if (items.length) {
      const rows = items.map((i, idx) => ({
        id: `ci_${req.user.id}_${idx}_${crypto.randomBytes(2).toString("hex")}`,
        uid: req.user.id,
        product_id: clean(i.productId || i.id, 80),
        size: clean(i.size, 40),
        color: clean(i.color, 40),
        qty: Math.max(1, Math.min(20, money(i.qty || 1))),
      }));
      await db.from("cart_items").insert(rows);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Wishlist Sync
app.get("/api/wishlist", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db.from("wishlist_items").select("product_id").eq("uid", req.user.id);
    res.json({ items: (data || []).map((x) => x.product_id) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/wishlist/toggle", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const productId = clean(req.body.productId, 80);
    const { data: existing } = await db
      .from("wishlist_items")
      .select("id")
      .eq("uid", req.user.id)
      .eq("product_id", productId)
      .maybeSingle();
    if (existing) {
      await db.from("wishlist_items").delete().eq("id", existing.id);
      return res.json({ ok: true, saved: false });
    }
    await db.from("wishlist_items").insert({
      id: `wi_${req.user.id}_${productId}`,
      uid: req.user.id,
      product_id: productId,
    });
    res.json({ ok: true, saved: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Saved Addresses
app.get("/api/addresses", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db
      .from("addresses")
      .select("*")
      .eq("uid", req.user.id)
      .order("is_default", { ascending: false });
    res.json({
      addresses: (data || []).map((a) => ({
        id: a.id,
        fullName: a.full_name,
        phone: a.phone,
        pincode: a.pincode,
        line1: a.line1,
        line2: a.line2,
        city: a.city,
        state: a.state,
        landmark: a.landmark,
        addressType: a.address_type,
        isDefault: !!a.is_default,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/addresses", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const id = clean(b.id, 80) || `addr_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
    const phone = clean(b.phone, 20).replace(/\D/g, "");
    const pincode = clean(b.pincode, 10).replace(/\D/g, "");
    if (!clean(b.fullName, 100) || phone.length < 10 || pincode.length !== 6 || !clean(b.line1, 200)) {
      return res.status(400).json({ error: "Full name, 10-digit mobile, 6-digit pincode, and street address are required." });
    }
    if (b.isDefault) {
      await db.from("addresses").update({ is_default: false }).eq("uid", req.user.id);
    }
    await db.from("addresses").upsert(
      {
        id,
        uid: req.user.id,
        full_name: clean(b.fullName, 100),
        phone,
        pincode,
        line1: clean(b.line1, 240),
        line2: clean(b.line2, 240),
        city: clean(b.city, 80),
        state: clean(b.state, 80),
        landmark: clean(b.landmark, 120),
        address_type: clean(b.addressType, 30) || "Home",
        is_default: !!b.isDefault,
      },
      { onConflict: "id" }
    );
    res.json({ ok: true, id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/addresses/:id", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("addresses").delete().eq("id", clean(req.params.id, 80)).eq("uid", req.user.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/notifications", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db
      .from("notifications")
      .select("*")
      .eq("uid", req.user.id)
      .order("created_at", { ascending: false })
      .limit(30);
    res.json({ notifications: data || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/notifications/read-all", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("notifications").update({ is_read: true }).eq("uid", req.user.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// CHECKOUT, RAZORPAY & COD ORDERS
// ============================================================================
app.post("/api/checkout/preview", async (req, res) => {
  try {
    const user = await currentUser(req).catch(() => null);
    const summary = await computeServerCheckout({
      items: req.body.items || [],
      couponCode: req.body.couponCode || "",
      shippingMethod: req.body.shippingMethod || "standard",
      uid: user?.id || "",
    });
    res.json({ ok: true, ...summary });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

async function finalizeStockAndCoupon(db, summary, orderId, uid) {
  for (const item of summary.items) {
    const nextStock = Math.max(0, item.product.stock - item.qty);
    await db.from("products").update({ stock: nextStock }).eq("id", item.productId);
    if (nextStock <= item.product.lowStockThreshold) {
      await notifyTelegramGroup(
        "notifyProducts",
        `⚠️ <b>Low Stock Alert!</b>\n📦 ${escHtml(item.productTitle)}\n📉 Remaining Stock: <b>${nextStock}</b>`,
        {}
      );
    }
  }
  if (summary.couponCode) {
    const { data: c } = await db.from("coupons").select("used_count").eq("code", summary.couponCode).maybeSingle();
    if (c) {
      await db
        .from("coupons")
        .update({ used_count: money(c.used_count) + 1 })
        .eq("code", summary.couponCode);
    }
    await db.from("coupon_usage").insert({
      id: `cu_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      code: summary.couponCode,
      uid: uid || "",
      order_id: orderId,
      discount_amount: summary.discountAmount,
    });
  }
}

app.post("/api/checkout/create-order", rateLimit(20, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const user = await currentUser(req).catch(() => null);
    const b = req.body || {};
    const address = b.address || {};
    const paymentMethod = String(b.paymentMethod || "razorpay").toLowerCase();
    const shippingMethod = String(b.shippingMethod || "standard").toLowerCase();

    const fullName = clean(address.fullName || b.guestName || user?.name, 100);
    const email = cleanEmail(b.guestEmail || user?.email);
    const phone = clean(address.phone || b.guestPhone || user?.phone, 20).replace(/\D/g, "");
    const pincode = clean(address.pincode, 10).replace(/\D/g, "");

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 10 || pincode.length !== 6 || !clean(address.line1, 200)) {
      return res.status(400).json({ error: "Please enter valid customer name, email, 10-digit phone, 6-digit pincode, and delivery address." });
    }

    const settings = await getConfigDoc("settings", defaults.settings);
    if (paymentMethod === "cod" && settings.codEnabled === false) {
      return res.status(400).json({ error: "Cash on Delivery is currently disabled." });
    }
    if (paymentMethod !== "cod" && settings.razorpayEnabled === false) {
      return res.status(400).json({ error: "Online payments are currently disabled." });
    }

    const summary = await computeServerCheckout({
      items: b.items || [],
      couponCode: b.couponCode || "",
      shippingMethod,
      uid: user?.id || "",
    });

    const orderId = `ord_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const orderNumber = `QK${Date.now().toString().slice(-8)}`;
    const nowIso = new Date().toISOString();

    if (paymentMethod === "cod") {
      const timeline = [{ status: "Order Placed", note: "Cash on Delivery order confirmed", at: nowIso }];
      await db.from("orders").insert({
        id: orderId,
        order_number: orderNumber,
        uid: user?.id || "",
        guest_email: email,
        guest_name: fullName,
        guest_phone: phone,
        address_snapshot: { ...address, fullName, phone, pincode },
        shipping_method: shippingMethod,
        payment_method: "cod",
        payment_status: "cod_pending",
        subtotal: summary.subtotal,
        discount_amount: summary.discountAmount,
        coupon_code: summary.couponCode,
        shipping_fee: summary.shippingFee,
        tax_amount: summary.taxAmount,
        total_amount: summary.totalAmount,
        order_status: "Order Placed",
        timeline,
      });

      await db.from("order_items").insert(
        summary.items.map((it, idx) => ({
          id: `oi_${orderId}_${idx}`,
          order_id: orderId,
          product_id: it.productId,
          product_title: it.productTitle,
          image_url: it.imageUrl,
          sku: it.sku,
          size: it.size,
          color: it.color,
          unit_price: it.unitPrice,
          qty: it.qty,
          line_total: it.lineTotal,
        }))
      );

      await finalizeStockAndCoupon(db, summary, orderId, user?.id || "");
      if (user?.id) {
        await db.from("cart_items").delete().eq("uid", user.id);
        await createNotification(user.id, "order", `Order ${orderNumber} Placed`, `COD order of ₹${summary.totalAmount} confirmed.`);
      }
      await notifyTelegramGroup(
        "notifyOrders",
        `🛍️ <b>New COD Order!</b>\n🆔 <code>${orderNumber}</code>\n👤 ${escHtml(fullName)} (${escHtml(phone)})\n💰 Total: <b>₹${summary.totalAmount.toLocaleString(
          "en-IN"
        )}</b>\n📍 ${escHtml(address.city || "")} - ${pincode}`,
        { photoUrl: summary.items[0]?.imageUrl, req }
      );
      return res.json({ ok: true, mode: "cod", orderId, orderNumber, totalAmount: summary.totalAmount });
    }

    // Online payment via Razorpay
    const rzpOrder = await razorpay.orders.create({
      amount: summary.totalAmount * 100,
      currency: "INR",
      receipt: orderNumber,
      notes: { orderId, uid: user?.id || "guest" },
    });

    await db.from("orders").insert({
      id: orderId,
      order_number: orderNumber,
      uid: user?.id || "",
      guest_email: email,
      guest_name: fullName,
      guest_phone: phone,
      address_snapshot: { ...address, fullName, phone, pincode },
      shipping_method: shippingMethod,
      payment_method: paymentMethod,
      payment_status: "pending",
      razorpay_order_id: rzpOrder.id,
      subtotal: summary.subtotal,
      discount_amount: summary.discountAmount,
      coupon_code: summary.couponCode,
      shipping_fee: summary.shippingFee,
      tax_amount: summary.taxAmount,
      total_amount: summary.totalAmount,
      order_status: "Payment Pending",
      timeline: [{ status: "Order Placed", note: "Awaiting online payment confirmation", at: nowIso }],
    });

    await db.from("order_items").insert(
      summary.items.map((it, idx) => ({
        id: `oi_${orderId}_${idx}`,
        order_id: orderId,
        product_id: it.productId,
        product_title: it.productTitle,
        image_url: it.imageUrl,
        sku: it.sku,
        size: it.size,
        color: it.color,
        unit_price: it.unitPrice,
        qty: it.qty,
        line_total: it.lineTotal,
      }))
    );

    await db.from("payments").insert({
      id: `pay_${rzpOrder.id}`,
      order_id: orderId,
      uid: user?.id || "",
      provider: "razorpay",
      razorpay_order_id: rzpOrder.id,
      amount: summary.totalAmount,
      status: "created",
    });

    res.json({
      ok: true,
      mode: "razorpay",
      orderId,
      orderNumber,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: "INR",
    });
  } catch (e) {
    res.status(400).json({ error: e.message || "Unable to create order." });
  }
});

app.post("/api/checkout/verify-razorpay", rateLimit(20, 60000), async (req, res) => {
  try {
    const db = requireDb();
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Incomplete payment response." });
    }
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    if (!timingSafeEqualText(expected, razorpay_signature)) {
      return res.status(400).json({ error: "Payment signature verification failed." });
    }

    const { data: order } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
    if (!order || order.razorpay_order_id !== razorpay_order_id) {
      return res.status(404).json({ error: "Order not found." });
    }
    if (order.payment_status === "paid") {
      return res.json({ ok: true, orderId: order.id, orderNumber: order.order_number });
    }

    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.status !== "captured" || payment.order_id !== razorpay_order_id) {
      return res.status(400).json({ error: "Payment not captured on Razorpay." });
    }
    if (money(payment.amount) !== money(order.total_amount) * 100) {
      return res.status(400).json({ error: "Payment amount mismatch." });
    }

    const { data: items } = await db.from("order_items").select("*").eq("order_id", order.id);
    const nextTimeline = [
      ...(Array.isArray(order.timeline) ? order.timeline : []),
      { status: "Payment Confirmed", note: `Paid via ${payment.method || "Razorpay"}`, at: new Date().toISOString() },
    ];

    await db
      .from("orders")
      .update({
        payment_status: "paid",
        razorpay_payment_id,
        order_status: "Payment Confirmed",
        timeline: nextTimeline,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    await db
      .from("payments")
      .update({ status: "captured", razorpay_payment_id, raw_meta: { method: payment.method || "" } })
      .eq("razorpay_order_id", razorpay_order_id);

    // Deduct stock & record coupon
    const products = await getActiveProducts();
    const pMap = new Map(products.map((p) => [p.id, p]));
    await finalizeStockAndCoupon(
      db,
      {
        items: (items || []).map((it) => ({
          productId: it.product_id,
          productTitle: it.product_title,
          qty: money(it.qty),
          product: pMap.get(it.product_id) || { stock: 0, lowStockThreshold: 5 },
        })),
        couponCode: order.coupon_code || "",
        discountAmount: money(order.discount_amount),
      },
      order.id,
      order.uid || ""
    );

    if (order.uid) {
      await db.from("cart_items").delete().eq("uid", order.uid);
      await createNotification(
        order.uid,
        "order",
        `Order ${order.order_number} Confirmed`,
        `Payment of ₹${order.total_amount} received via Razorpay.`
      );
    }

    await notifyTelegramGroup(
      "notifyOrders",
      `💳 <b>New Paid Order!</b>\n🆔 <code>${order.order_number}</code>\n👤 ${escHtml(order.guest_name)} (${escHtml(
        order.guest_phone
      )})\n💰 Paid: <b>₹${money(order.total_amount).toLocaleString("en-IN")}</b>\n🧾 Payment: <code>${escHtml(
        razorpay_payment_id
      )}</code>`,
      { photoUrl: items?.[0]?.image_url, req }
    );

    res.json({ ok: true, orderId: order.id, orderNumber: order.order_number });
  } catch (e) {
    res.status(500).json({ error: e.message || "Payment verification failed." });
  }
});

// ============================================================================
// CUSTOMER ORDERS, TRACKING, CANCEL, RETURNS, REVIEWS & Q&A
// ============================================================================
app.get("/api/orders", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data: orders } = await db
      .from("orders")
      .select("*")
      .eq("uid", req.user.id)
      .order("created_at", { ascending: false });
    const ids = (orders || []).map((o) => o.id);
    let itemMap = {};
    if (ids.length) {
      const { data: allItems } = await db.from("order_items").select("*").in("order_id", ids);
      (allItems || []).forEach((it) => {
        if (!itemMap[it.order_id]) itemMap[it.order_id] = [];
        itemMap[it.order_id].push(it);
      });
    }
    res.json({ orders: (orders || []).map((o) => mapOrder(o, itemMap[o.id] || [])) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/orders/:id", async (req, res) => {
  try {
    const db = requireDb();
    const idOrNum = clean(req.params.id, 80);
    const { data: order } = await db
      .from("orders")
      .select("*")
      .or(`id.eq.${idOrNum},order_number.eq.${idOrNum}`)
      .maybeSingle();
    if (!order) return res.status(404).json({ error: "Order not found." });

    const user = await currentUser(req).catch(() => null);
    const adminOk = isAdmin(req);
    const guestEmail = cleanEmail(req.query.email || "");
    if (!adminOk && order.uid && user?.id !== order.uid && (!guestEmail || guestEmail !== order.guest_email)) {
      // Allow public tracking summary by orderNumber without leaking private address if unauthenticated
      if (idOrNum === order.order_number) {
        return res.json({
          trackingOnly: true,
          order: {
            id: order.id,
            orderNumber: order.order_number,
            orderStatus: order.order_status,
            trackingNumber: order.tracking_number,
            courierName: order.courier_name,
            timeline: order.timeline || [],
            createdAt: order.created_at,
          },
        });
      }
      return res.status(403).json({ error: "Not authorized to view this order." });
    }

    const [{ data: items }, { data: returns }] = await Promise.all([
      db.from("order_items").select("*").eq("order_id", order.id),
      db.from("return_requests").select("*").eq("order_id", order.id),
    ]);
    res.json({ order: mapOrder(order, items || []), returns: returns || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/orders/:id/cancel", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.params.id, 80);
    const reason = clean(req.body.reason, 400) || "Cancelled by customer";
    const { data: order } = await db.from("orders").select("*").eq("id", id).eq("uid", req.user.id).maybeSingle();
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (["Shipped", "Out for Delivery", "Delivered", "Cancelled", "Returned"].includes(order.order_status)) {
      return res.status(400).json({ error: `Cannot cancel order in "${order.order_status}" stage.` });
    }
    const nextTimeline = [
      ...(Array.isArray(order.timeline) ? order.timeline : []),
      { status: "Cancelled", note: reason, at: new Date().toISOString() },
    ];
    await db
      .from("orders")
      .update({ order_status: "Cancelled", cancel_reason: reason, timeline: nextTimeline, updated_at: new Date().toISOString() })
      .eq("id", id);
    await createNotification(req.user.id, "order", `Order ${order.order_number} Cancelled`, reason);
    await notifyTelegramGroup("notifyOrders", `❌ <b>Order Cancelled</b>\n🆔 <code>${order.order_number}</code>\n📝 ${escHtml(reason)}`, { req });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/orders/:id/return", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.params.id, 80);
    const reason = clean(req.body.reason, 200);
    const details = clean(req.body.details, 1000);
    if (!reason) return res.status(400).json({ error: "Return reason is required." });
    const { data: order } = await db.from("orders").select("*").eq("id", id).eq("uid", req.user.id).maybeSingle();
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (order.order_status !== "Delivered") {
      return res.status(400).json({ error: "Returns can only be requested for delivered orders." });
    }
    const retId = `ret_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`;
    await db.from("return_requests").insert({
      id: retId,
      order_id: order.id,
      uid: req.user.id,
      reason,
      details,
      type: "return",
      status: "pending",
      refund_amount: money(order.total_amount),
      refund_status: "pending",
    });
    await notifyTelegramGroup(
      "notifyOrders",
      `↩️ <b>Return Request</b>\n🆔 Order: <code>${order.order_number}</code>\n📝 ${escHtml(reason)}`,
      { req }
    );
    res.json({ ok: true, id: retId });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Reviews (Verified purchase enforced) & Q&A
app.get("/api/my-reviews", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db.from("reviews").select("*").eq("uid", req.user.id).order("created_at", { ascending: false });
    res.json({ reviews: data || [] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/reviews", guardUser, async (req, res) => {
  try {
    const db = requireDb();
    const productId = clean(req.body.productId, 80);
    const rating = Math.max(1, Math.min(5, money(req.body.rating)));
    const title = clean(req.body.title, 120);
    const comment = clean(req.body.comment, 1200);
    if (!productId || !comment) return res.status(400).json({ error: "Review comment is required." });

    const { data: deliveredOrders } = await db
      .from("orders")
      .select("id")
      .eq("uid", req.user.id)
      .eq("order_status", "Delivered");

    const orderIds = (deliveredOrders || []).map((o) => o.id);
    let verifiedPurchase = false;
    if (orderIds.length) {
      const { data: match } = await db
        .from("order_items")
        .select("id")
        .in("order_id", orderIds)
        .eq("product_id", productId)
        .limit(1);
      verifiedPurchase = !!(match && match.length);
    }

    if (!verifiedPurchase) {
      return res.status(403).json({ error: "Only customers who received this delivered product can submit a verified review." });
    }

    await db.from("reviews").insert({
      id: `rev_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      product_id: productId,
      uid: req.user.id,
      user_name: req.user.name,
      rating,
      title,
      comment,
      verified_purchase: true,
      status: "approved",
    });

    const { data: allRevs } = await db
      .from("reviews")
      .select("rating")
      .eq("product_id", productId)
      .eq("status", "approved");
    if (allRevs && allRevs.length) {
      const avg = (allRevs.reduce((s, r) => s + Number(r.rating), 0) / allRevs.length).toFixed(2);
      await db.from("products").update({ avg_rating: Number(avg), review_count: allRevs.length }).eq("id", productId);
    }

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/reviews/:id/report", async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.params.id, 80);
    const { data: r } = await db.from("reviews").select("reported_count").eq("id", id).maybeSingle();
    if (r) await db.from("reviews").update({ reported_count: money(r.reported_count) + 1 }).eq("id", id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/questions", async (req, res) => {
  try {
    const db = requireDb();
    const user = await currentUser(req).catch(() => null);
    const productId = clean(req.body.productId, 80);
    const question = clean(req.body.question, 500);
    if (!productId || question.length < 5) return res.status(400).json({ error: "Enter your question (min 5 chars)." });
    await db.from("product_questions").insert({
      id: `qa_${Date.now()}_${crypto.randomBytes(2).toString("hex")}`,
      product_id: productId,
      uid: user?.id || "",
      user_name: user?.name || clean(req.body.userName, 60) || "Shopper",
      question,
    });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// AI Chatbot
app.post("/api/chatbot", async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(503).json({ error: "AI Assistant is not configured." });
    const [chatbot, settings, products] = await Promise.all([
      getConfigDoc("chatbot", defaults.chatbot),
      getConfigDoc("settings", defaults.settings),
      getActiveProducts(),
    ]);
    const message = clean(req.body.message, 1200);
    if (!message) return res.status(400).json({ error: "Message is required." });
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-8) : [];
    const contents = [];
    history.forEach((h) => {
      if (h?.role === "user" || h?.role === "model") contents.push({ role: h.role, parts: [{ text: clean(h.text, 1000) }] });
    });
    contents.push({ role: "user", parts: [{ text: message }] });
    const prodCtx = products.slice(0, 20).map((p) => `${p.title} (${p.category}): ₹${p.amount}`).join(" | ");
    const system = `You are ${chatbot.name} for ${settings.siteName}. ${chatbot.prompt}\nCatalog: ${prodCtx}\nFree shipping above ₹${settings.freeShippingThreshold}.`;
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents, systemInstruction: { parts: [{ text: system }] }, generationConfig: { temperature: 0.4, maxOutputTokens: 500 } }),
      }
    );
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error?.message || "Gemini error");
    const answer = d.candidates?.[0]?.content?.parts?.map((x) => x.text || "").join("").trim() || "How can I help?";
    res.json({ ok: true, answer });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// ADMIN AUTH & COMPLETE DASHBOARD API
// ============================================================================
app.post("/api/admin/login", rateLimit(15, 60000), (req, res) => {
  const password = String(req.body.password || "");
  if (!timingSafeEqualText(password, ADMIN_PASSWORD)) return res.status(401).json({ error: "Wrong admin password." });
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
    const [
      settings,
      banners,
      chatbot,
      telegramSettings,
      products,
      categories,
      usersRes,
      ordersRes,
      orderItemsRes,
      couponsRes,
      reviewsRes,
      returnsRes,
      qaRes,
      contactRes,
      auditRes,
    ] = await Promise.all([
      getConfigDoc("settings", defaults.settings),
      getConfigDoc("banners", defaults.banners),
      getConfigDoc("chatbot", defaults.chatbot),
      getConfigDoc("telegram", defaults.telegram),
      getAllProducts(),
      getActiveCategories(),
      db.from("users").select("*").order("created_at", { ascending: false }),
      db.from("orders").select("*").order("created_at", { ascending: false }).limit(250),
      db.from("order_items").select("*"),
      db.from("coupons").select("*").order("created_at", { ascending: false }),
      db.from("reviews").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("return_requests").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("product_questions").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
    ]);

    const itemMap = {};
    (orderItemsRes.data || []).forEach((it) => {
      if (!itemMap[it.order_id]) itemMap[it.order_id] = [];
      itemMap[it.order_id].push(it);
    });
    const orders = (ordersRes.data || []).map((o) => mapOrder(o, itemMap[o.id] || []));
    const users = (usersRes.data || []).map(mapUser);
    const coupons = couponsRes.data && couponsRes.data.length ? couponsRes.data : defaultCoupons;

    const validOrders = orders.filter((o) => o.orderStatus !== "Cancelled");
    const totalRevenue = validOrders.reduce((s, o) => s + o.totalAmount, 0);
    const pendingOrders = orders.filter((o) => ["Order Placed", "Payment Confirmed", "Processing", "Packed", "Shipped", "Out for Delivery"].includes(o.orderStatus)).length;
    const deliveredOrders = orders.filter((o) => o.orderStatus === "Delivered").length;
    const cancelledOrders = orders.filter((o) => o.orderStatus === "Cancelled").length;
    const lowStockProducts = products.filter((p) => p.stock <= p.lowStockThreshold);

    // Build 7-day revenue series for chart
    const revByDay = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const dayKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const rev = validOrders
        .filter((o) => String(o.createdAt || "").slice(0, 10) === dayKey)
        .reduce((s, o) => s + o.totalAmount, 0);
      revByDay.push({ label, revenue: rev });
    }

    const tgEnv = getTelegramEnv();
    const r2Cfg = getR2Config();
    res.set("Cache-Control", "no-store");
    res.json({
      settings,
      banners,
      chatbot,
      telegram: {
        ...telegramSettings,
        botConfigured: !!tgEnv.token,
        groupConfigured: !!(telegramSettings.groupIdOverride || tgEnv.groupId),
        defaultGroupId: tgEnv.groupId,
      },
      r2: { configured: r2Cfg.configured, bucket: r2Cfg.bucket || "" },
      products,
      categories,
      users,
      orders,
      coupons,
      reviews: reviewsRes.data || [],
      returns: returnsRes.data || [],
      questions: qaRes.data || [],
      contactMessages: contactRes.data || [],
      auditLogs: auditRes.data || [],
      stats: {
        totalRevenue,
        totalOrders: orders.length,
        totalCustomers: users.length,
        totalProducts: products.length,
        pendingOrders,
        deliveredOrders,
        cancelledOrders,
        lowStockCount: lowStockProducts.length,
        lowStockProducts,
        revByDay,
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message || "Unable to load admin data." });
  }
});

app.post("/api/admin/upload-image", guardAdmin, async (req, res) => {
  try {
    const { buffer, mime, ext } = parseBase64Image(req.body?.image);
    const folder = clean(req.body?.folder, 40) || "products";
    const prefix = clean(req.body?.name, 40) || "img";
    const uploaded = await uploadBufferToR2(buffer, { folder, ext, contentType: mime, prefix });
    res.json({ ok: true, imageUrl: uploaded.url, key: uploaded.key });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/product", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const isNew = !clean(b.id, 80);
    const id = clean(b.id, 80) || `prod_${Date.now()}`;
    const amount = money(b.amount);
    const mrp = Math.max(amount, money(b.mrp) || 0);
    const row = {
      id,
      title: clean(b.title, 180),
      slug: clean(b.slug || b.title, 120).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      sku: clean(b.sku, 60) || `QK-${id.slice(-5).toUpperCase()}`,
      brand: clean(b.brand, 80) || "Qikly",
      category: clean(b.category, 60) || "Deals",
      subcategory: clean(b.subcategory, 60),
      badge: clean(b.badge, 40) || "TRENDING",
      amount,
      mrp: mrp > amount ? mrp : 0,
      stock: Math.max(0, money(b.stock ?? 50)),
      low_stock_threshold: Math.max(1, money(b.lowStockThreshold ?? 5)),
      delivery_text: clean(b.deliveryText, 120) || "Free Express Delivery",
      image_url: clean(b.imageUrl, 1200),
      gallery: Array.isArray(b.gallery) && b.gallery.length ? b.gallery.slice(0, 8) : [clean(b.imageUrl, 1200)],
      description: clean(b.description, 2500),
      highlights: Array.isArray(b.highlights) ? b.highlights : [],
      specifications: Array.isArray(b.specifications) ? b.specifications : [],
      variants: b.variants || { sizes: [], colors: [] },
      is_featured: !!b.isFeatured,
      is_trending: !!b.isTrending,
      is_bestseller: !!b.isBestseller,
      is_new_arrival: b.isNewArrival !== false,
      active: b.active !== false,
      sort_order: Number(b.sortOrder) || Date.now(),
      updated_at: new Date().toISOString(),
    };
    if (!row.title || !row.amount || !isValidMediaUrl(row.image_url)) {
      return res.status(400).json({ error: "Product title, sale price, and valid R2/HTTPS image URL are required." });
    }
    const { error } = await db.from("products").upsert(row, { onConflict: "id" });
    if (error) throw new Error(error.message);
    await addAuditLog("admin", isNew ? "create_product" : "update_product", id, { title: row.title, amount: row.amount });

    if (b.notifyGroup !== false) {
      await notifyTelegramGroup(
        getConfigDoc,
        defaults,
        "notifyProducts",
        `${isNew ? "🆕 <b>New Product Added!</b>" : "✏️ <b>Product Updated</b>"}\n\n<b>${escHtml(
          row.title
        )}</b>\n🏷️ ${escHtml(row.category)} • 💰 <b>₹${row.amount.toLocaleString("en-IN")}</b>\n📦 Stock: ${row.stock}`,
        { photoUrl: row.image_url, req }
      );
    }
    res.json({ ok: true, id, product: mapProduct(row) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-product", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.body.id, 80);
    await db.from("products").delete().eq("id", id);
    await addAuditLog("admin", "delete_product", id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/product/post-telegram", guardAdmin, async (req, res) => {
  try {
    const all = await getAllProducts();
    const p = all.find((x) => x.id === clean(req.body.id, 80));
    if (!p) return res.status(404).json({ error: "Product not found." });
    const ok = await notifyTelegramGroup(
      getConfigDoc,
      defaults,
      "broadcast",
      `🔥 <b>FEATURED DEAL!</b>\n\n📦 <b>${escHtml(p.title)}</b>\n💰 Price: <b>₹${p.amount.toLocaleString("en-IN")}</b>\n${escHtml(
        p.description.slice(0, 280)
      )}`,
      { photoUrl: p.imageUrl, req }
    );
    if (!ok) return res.status(400).json({ error: "Telegram bot/group is not configured." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/category", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const id = clean(b.id, 80) || `cat_${Date.now()}`;
    const name = clean(b.name, 80);
    if (!name) return res.status(400).json({ error: "Category name is required." });
    await db.from("categories").upsert(
      {
        id,
        name,
        slug: clean(b.slug || name, 80).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        parent_id: clean(b.parentId, 80),
        image_url: clean(b.imageUrl, 1200),
        description: clean(b.description, 300),
        sort_order: money(b.sortOrder),
        active: b.active !== false,
      },
      { onConflict: "id" }
    );
    await addAuditLog("admin", "save_category", id, { name });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-category", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("categories").delete().eq("id", clean(req.body.id, 80));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/order/update", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const { id, orderStatus, paymentStatus, trackingNumber, courierName } = req.body || {};
    const { data: order } = await db.from("orders").select("*").eq("id", clean(id, 80)).maybeSingle();
    if (!order) return res.status(404).json({ error: "Order not found." });

    const timeline = Array.isArray(order.timeline) ? [...order.timeline] : [];
    if (orderStatus && orderStatus !== order.order_status) {
      timeline.push({
        status: orderStatus,
        note: trackingNumber ? `Tracking: ${trackingNumber} (${courierName || "Courier"})` : `Updated to ${orderStatus}`,
        at: new Date().toISOString(),
      });
    }

    await db
      .from("orders")
      .update({
        order_status: clean(orderStatus, 60) || order.order_status,
        payment_status: clean(paymentStatus, 40) || order.payment_status,
        tracking_number: clean(trackingNumber, 120) || order.tracking_number,
        courier_name: clean(courierName, 80) || order.courier_name,
        timeline,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (order.uid && orderStatus) {
      await createNotification(
        order.uid,
        "order",
        `Order ${order.order_number}: ${orderStatus}`,
        trackingNumber ? `Shipped via ${courierName || "Courier"} (${trackingNumber})` : `Your order status is now ${orderStatus}.`
      );
    }
    await addAuditLog("admin", "update_order", order.id, { orderStatus, trackingNumber });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/order/refund", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const orderId = clean(req.body.orderId, 80);
    const { data: order } = await db.from("orders").select("*").eq("id", orderId).maybeSingle();
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (order.razorpay_payment_id && process.env.RAZORPAY_KEY_SECRET) {
      await razorpay.payments.refund(order.razorpay_payment_id, { amount: money(order.total_amount) * 100 });
    }
    const timeline = [
      ...(Array.isArray(order.timeline) ? order.timeline : []),
      { status: "Refunded", note: "Refund processed by admin", at: new Date().toISOString() },
    ];
    await db.from("orders").update({ payment_status: "refunded", order_status: "Returned", timeline }).eq("id", orderId);
    if (order.uid) {
      await createNotification(order.uid, "refund", `Refund Processed (${order.order_number})`, `₹${order.total_amount} refund initiated.`);
    }
    await addAuditLog("admin", "refund_order", orderId, { amount: order.total_amount });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/return/action", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const id = clean(req.body.id, 80);
    const status = String(req.body.status || "approved");
    const adminNote = clean(req.body.adminNote, 400);
    const { data: ret } = await db.from("return_requests").select("*").eq("id", id).maybeSingle();
    if (!ret) return res.status(404).json({ error: "Return request not found." });

    await db
      .from("return_requests")
      .update({
        status,
        admin_note: adminNote,
        refund_status: status === "approved" ? "processed" : "rejected",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (ret.uid) {
      await createNotification(
        ret.uid,
        "return",
        `Return Request ${status.toUpperCase()}`,
        adminNote || `Your return request has been ${status}.`
      );
    }
    await addAuditLog("admin", "return_action", id, { status });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/admin/orders/export-csv", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const { data } = await db.from("orders").select("*").order("created_at", { ascending: false });
    const header = "OrderNumber,Customer,Email,Phone,Total,PaymentMethod,PaymentStatus,OrderStatus,Date\n";
    const rows = (data || [])
      .map((o) =>
        [
          o.order_number,
          `"${String(o.guest_name || "").replace(/"/g, '""')}"`,
          o.guest_email,
          o.guest_phone,
          o.total_amount,
          o.payment_method,
          o.payment_status,
          o.order_status,
          o.created_at,
        ].join(",")
      )
      .join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=qikly-orders.csv");
    res.send(header + rows);
  } catch (e) {
    res.status(500).send(e.message);
  }
});

app.post("/api/admin/coupon", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    const b = req.body || {};
    const code = clean(b.code, 40).toUpperCase();
    if (!code) return res.status(400).json({ error: "Coupon code is required." });
    await db.from("coupons").upsert(
      {
        code,
        type: b.type || "percent",
        value: money(b.value),
        min_cart: money(b.minCart),
        max_discount: money(b.maxDiscount),
        usage_limit: money(b.usageLimit),
        per_user_limit: Math.max(1, money(b.perUserLimit || 1)),
        first_order_only: !!b.firstOrderOnly,
        category: clean(b.category, 60),
        expires_at: b.expiresAt ? new Date(b.expiresAt).toISOString() : null,
        active: b.active !== false,
      },
      { onConflict: "code" }
    );
    await addAuditLog("admin", "save_coupon", code);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/delete-coupon", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("coupons").delete().eq("code", clean(req.body.code, 40).toUpperCase());
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/review/moderate", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("reviews").update({ status: clean(req.body.status, 30) }).eq("id", clean(req.body.id, 80));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/question/answer", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db
      .from("product_questions")
      .update({ answer: clean(req.body.answer, 1000), answered_by: "Qikly Team" })
      .eq("id", clean(req.body.id, 80));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/user/toggle", guardAdmin, async (req, res) => {
  try {
    const db = requireDb();
    await db.from("users").update({ active: req.body.active !== false }).eq("id", clean(req.body.uid, 80));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/banners", guardAdmin, async (req, res) => {
  try {
    const banners = Array.isArray(req.body.banners) ? req.body.banners : defaults.banners;
    await setConfigDoc("banners", banners);
    await addAuditLog("admin", "update_banners");
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/settings", guardAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const cur = await getConfigDoc("settings", defaults.settings);
    const merged = { ...cur, ...b };
    await setConfigDoc("settings", merged);
    await addAuditLog("admin", "update_settings");
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/chatbot", guardAdmin, async (req, res) => {
  try {
    await setConfigDoc("chatbot", { ...defaults.chatbot, ...(req.body || {}) });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/settings", guardAdmin, async (req, res) => {
  try {
    await setConfigDoc("telegram", { ...defaults.telegram, ...(req.body || {}) });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/setup", guardAdmin, async (req, res) => {
  try {
    const env = getTelegramEnv();
    if (!env.token) return res.status(400).json({ error: "TELEGRAM_BOT_TOKEN is missing." });
    const proto = req.headers["x-forwarded-proto"] || "https";
    const webhookUrl = clean(req.body.webhookUrl, 400) || `${proto}://${req.headers.host}/api/telegram/webhook`;
    await tgApi("setWebhook", { url: webhookUrl, allowed_updates: ["message", "callback_query"] });
    await tgApi("setMyCommands", {
      commands: [
        { command: "help", description: "Show store admin commands" },
        { command: "products", description: "Manage products" },
        { command: "stats", description: "Store revenue & orders" },
        { command: "orders", description: "Latest customer orders" },
        { command: "broadcast", description: "Post message to group" },
        { command: "myid", description: "Get Telegram IDs" },
      ],
    });
    res.json({ ok: true, webhookUrl });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/admin/telegram/test", guardAdmin, async (req, res) => {
  try {
    const ok = await notifyTelegramGroup(getConfigDoc, defaults, "broadcast", "✅ <b>Qikly Shop Bot Connected!</b>", { req });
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
      const uploaded = await uploadBufferToR2(buffer, { folder: "broadcasts", ext, contentType: mime, prefix: "bc" });
      photoUrl = uploaded.url;
    }
    const ok = await notifyTelegramGroup(getConfigDoc, defaults, "broadcast", `📢 <b>Store Announcement</b>\n\n${escHtml(message)}`, {
      photoUrl,
      req,
    });
    if (!ok) return res.status(400).json({ error: "Could not post to Telegram group." });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ============================================================================
// TELEGRAM BOT WEBHOOK
// ============================================================================
app.post("/api/telegram/webhook", async (req, res) => {
  try {
    const db = requireDb();
    const update = req.body || {};

    if (update.callback_query) {
      const cq = update.callback_query;
      const fromId = cq.from?.id;
      const chatId = cq.message?.chat?.id;
      const data = String(cq.data || "");
      if (!isTelegramAdmin(fromId)) {
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "⛔ Admin only.", show_alert: true }).catch(() => {});
        return res.json({ ok: true });
      }
      if (data.startsWith("del_prod:")) {
        const pid = data.slice(9);
        await db.from("products").delete().eq("id", pid);
        await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Deleted" });
        await tgApi("sendMessage", { chat_id: chatId, text: `🗑️ Deleted product <code>${escHtml(pid)}</code>`, parse_mode: "HTML" });
      } else if (data.startsWith("post_prod:")) {
        const pid = data.slice(10);
        const all = await getAllProducts();
        const p = all.find((x) => x.id === pid);
        if (p) {
          await notifyTelegramGroup(
            getConfigDoc,
            defaults,
            "broadcast",
            `🔥 <b>${escHtml(p.title)}</b>\n💰 <b>₹${p.amount.toLocaleString("en-IN")}</b>\n${escHtml(p.description.slice(0, 250))}`,
            { photoUrl: p.imageUrl, req }
          );
          await tgApi("answerCallbackQuery", { callback_query_id: cq.id, text: "Posted to group!" });
        }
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
        text: `🆔 User ID: <code>${fromId}</code>\n💬 Chat ID: <code>${chatId}</code>`,
        parse_mode: "HTML",
      });
      return res.json({ ok: true });
    }
    if (!isTelegramAdmin(fromId)) {
      await tgApi("sendMessage", { chat_id: chatId, text: `⛔ Unauthorized. Add <code>${fromId}</code> to TELEGRAM_ADMIN_IDS.`, parse_mode: "HTML" });
      return res.json({ ok: true });
    }

    if (cmd === "/start" || cmd === "/help") {
      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `🛍️ <b>Qikly Shop Admin Bot</b>\n\nSend photo + caption:\n<code>/addproduct Title | Price | Category | Desc | MRP</code>\n\n/products • /delproduct &lt;id&gt; • /editprice &lt;id&gt; &lt;price&gt;\n/broadcast &lt;msg&gt; • /stats • /orders`,
        parse_mode: "HTML",
      });
    } else if (cmd === "/addproduct") {
      const parts = argText.split("|").map((s) => s.trim());
      if (parts.length < 2) {
        await tgApi("sendMessage", { chat_id: chatId, text: "Format: /addproduct Title | Price | Category | Desc | MRP" });
        return res.json({ ok: true });
      }
      let imageUrl = "";
      if (msg.photo?.length) {
        const up = await downloadTelegramPhotoToR2(msg.photo);
        imageUrl = up.url;
      } else if (parts[3] && isValidMediaUrl(parts[3])) {
        imageUrl = parts[3];
      } else {
        await tgApi("sendMessage", { chat_id: chatId, text: "⚠️ Attach a photo (auto-uploads to R2) or pass image URL." });
        return res.json({ ok: true });
      }
      const id = `prod_${Date.now()}`;
      const amount = money(parts[1]);
      const row = {
        id,
        title: clean(parts[0], 180),
        amount,
        mrp: money(parts[4] || 0),
        category: clean(parts[2] || "Deals", 60),
        image_url: imageUrl,
        gallery: [imageUrl],
        description: clean(parts[3] || "Curated deal on Qikly Shop.", 1200),
        stock: 50,
        active: true,
        sort_order: Date.now(),
      };
      await db.from("products").insert(row);
      await tgApi("sendMessage", { chat_id: chatId, text: `✅ Added <b>${escHtml(row.title)}</b> (₹${amount}) to Supabase & R2!`, parse_mode: "HTML" });
      await notifyTelegramGroup(getConfigDoc, defaults, "notifyProducts", `🆕 <b>${escHtml(row.title)}</b>\n💰 <b>₹${amount.toLocaleString("en-IN")}</b>`, { photoUrl: imageUrl, req });
    } else if (cmd === "/delproduct") {
      await db.from("products").delete().eq("id", clean(argText, 80));
      await tgApi("sendMessage", { chat_id: chatId, text: `🗑️ Deleted ${escHtml(argText)}` });
    } else if (cmd === "/editprice") {
      const [pid, pr] = argText.split(/\s+/);
      await db.from("products").update({ amount: money(pr) }).eq("id", pid);
      await tgApi("sendMessage", { chat_id: chatId, text: `✅ Updated price of ${escHtml(pid)} to ₹${money(pr)}` });
    } else if (cmd === "/products") {
      const rows = await getAllProducts();
      for (const p of rows.slice(0, 8)) {
        await tgApi("sendMessage", {
          chat_id: chatId,
          text: `📦 <b>${escHtml(p.title)}</b>\n💰 ₹${p.amount} • Stock: ${p.stock}\n🆔 <code>${p.id}</code>`,
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [[{ text: "📢 Post", callback_data: `post_prod:${p.id}` }, { text: "🗑️ Delete", callback_data: `del_prod:${p.id}` }]] },
        });
      }
    } else if (cmd === "/stats") {
      const [{ count: uCount }, { data: orders }] = await Promise.all([
        db.from("users").select("id", { count: "exact", head: true }),
        db.from("orders").select("total_amount, order_status"),
      ]);
      const rev = (orders || []).filter((o) => o.order_status !== "Cancelled").reduce((s, o) => s + money(o.total_amount), 0);
      await tgApi("sendMessage", {
        chat_id: chatId,
        text: `📊 <b>Store Stats</b>\n👥 Customers: <b>${uCount || 0}</b>\n🛍️ Orders: <b>${(orders || []).length}</b>\n💰 Revenue: <b>₹${rev.toLocaleString("en-IN")}</b>`,
        parse_mode: "HTML",
      });
    } else if (cmd === "/orders") {
      const { data: orders } = await db.from("orders").select("*").order("created_at", { ascending: false }).limit(8);
      const lines = (orders || []).map((o) => `• <code>${o.order_number}</code> — ₹${o.total_amount} (${o.order_status})`);
      await tgApi("sendMessage", { chat_id: chatId, text: lines.length ? `🛍️ <b>Recent Orders</b>\n${lines.join("\n")}` : "No orders yet.", parse_mode: "HTML" });
    } else if (cmd === "/broadcast" && argText) {
      let photoUrl = "";
      if (msg.photo?.length) photoUrl = (await downloadTelegramPhotoToR2(msg.photo)).url;
      await notifyTelegramGroup(getConfigDoc, defaults, "broadcast", `📢 <b>Announcement</b>\n\n${escHtml(argText)}`, { photoUrl, req });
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
    googleLoginConfigured: !!GOOGLE_CLIENT_ID,
    razorpayConfigured: !!process.env.RAZORPAY_KEY_ID && !!process.env.RAZORPAY_KEY_SECRET,
    r2Configured: getR2Config().configured,
    telegramConfigured: !!getTelegramEnv().token,
  })
);

module.exports = app;
