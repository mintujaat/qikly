const crypto = require("crypto");

const clean = (v, max = 5000) => String(v ?? "").trim().slice(0, max);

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

// Presigned URL generator for both Direct Browser-to-R2 Upload (PUT) and Private Video Playback (GET)
function getPresignedR2Url(method, key, { expiresIn = 900, contentType = "" } = {}) {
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
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const queryParams = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.max(60, Math.min(604800, expiresIn))),
    "X-Amz-SignedHeaders": contentType ? "content-type;host" : "host",
  };

  const canonicalQuery = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`)
    .join("&");

  const canonicalHeaders = contentType
    ? `content-type:${contentType}\nhost:${host}\n`
    : `host:${host}\n`;
  const signedHeaders = contentType ? "content-type;host" : "host";

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, "auto");
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

async function r2SignedFetch(method, key, bodyBuffer = null, contentType = "") {
  const cfg = getR2Config();
  if (!cfg.configured) throw new Error("Cloudflare R2 is not configured.");
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const encodedKey = encodeR2Key(key);
  const canonicalUri = `/${encodeURIComponent(cfg.bucket)}/${encodedKey}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const payload = bodyBuffer ? Buffer.from(bodyBuffer) : Buffer.alloc(0);
  const payloadHash = sha256Hex(payload);
  const headersToSign = { host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  if (contentType) headersToSign["content-type"] = contentType;

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");
  const canonicalRequest = [method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, "auto");
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  const fetchHeaders = {
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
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
  if (buffer.length > 9 * 1024 * 1024) throw new Error("Poster must be under 9 MB.");
  const extMap = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp" };
  return { buffer, mime, ext: extMap[mime] || "jpg" };
}

async function uploadBufferToR2(buffer, { folder = "posters", ext = "jpg", contentType = "image/jpeg", prefix = "img" } = {}) {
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

module.exports = { getR2Config, getPresignedR2Url, r2SignedFetch, parseBase64Image, uploadBufferToR2 };
