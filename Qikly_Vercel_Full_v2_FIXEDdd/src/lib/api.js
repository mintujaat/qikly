export const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1607082348824-0a96f2a8b2f3?auto=format&fit=crop&w=900&q=80";

export function formatMoney(n) {
  return `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
}

export function formatDate(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    cache: "no-store",
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function getProductCategory(p) {
  if (p?.category && String(p.category).trim()) return String(p.category).trim();
  const text = `${p?.title || ""} ${p?.description || ""}`.toLowerCase();
  const m = text.match(/\[\[category=([^\]]+)\]\]/i);
  if (m) return m[1].trim();
  if (/phone|mobile|laptop|earbud|watch|electronic|speaker|tablet|headphone/.test(text)) return "Electronics";
  if (/dress|shirt|jean|fashion|shoe|sandal|kurta|saree|hoodie/.test(text)) return "Fashion";
  if (/gift|hamper|diya|sweet|dry fruit|box/.test(text)) return "Gifts";
  if (/beauty|makeup|skincare|perfume/.test(text)) return "Beauty";
  if (/home|kitchen|lamp|decor|light|chair|mug/.test(text)) return "Home";
  if (/toy|game|kids/.test(text)) return "Kids";
  return "Deals";
}

export function cleanDescription(s) {
  return String(s || "")
    .replace(/^\[\[category=[^\]]+\]\]\s*/i, "")
    .trim();
}

export function getDiscountPercent(amount, mrp) {
  const a = Number(amount || 0);
  const m = Number(mrp || 0);
  if (m > a && a > 0) return Math.round(((m - a) / m) * 100);
  return 0;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export function getInitials(name) {
  return (
    String(name || "Q")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((x) => x[0])
      .join("")
      .toUpperCase() || "Q"
  );
}
