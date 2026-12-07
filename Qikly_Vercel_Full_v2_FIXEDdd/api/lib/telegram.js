const { uploadBufferToR2 } = require("./r2");

const clean = (v, max = 5000) => String(v ?? "").trim().slice(0, max);
const money = (v) => Math.round(Number(v) || 0);
const escHtml = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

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

async function notifyTelegramGroup(getConfigDoc, defaults, eventKey, htmlText, opts = {}) {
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
        // Fallback to text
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

module.exports = {
  getTelegramEnv,
  isTelegramAdmin,
  tgApi,
  notifyTelegramGroup,
  downloadTelegramPhotoToR2,
  escHtml,
  money,
  clean,
};
