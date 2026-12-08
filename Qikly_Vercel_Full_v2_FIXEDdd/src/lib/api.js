export const FALLBACK_POSTER =
  "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=800&q=80";

export const VIEWER_TOKEN_KEY = "vx_viewer_token";
export const VIEWER_SESSION_KEY = "vx_viewer_session";

export function formatMoney(n) {
  return `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
}

export function formatDate(v) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function formatDuration(sec) {
  const s = Math.floor(Number(sec || 0));
  if (!Number.isFinite(s) || s <= 0) return "0:00";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

export async function apiFetch(url, options = {}) {
  let token = "";
  try {
    token = localStorage.getItem(VIEWER_TOKEN_KEY) || "";
  } catch {}
  const res = await fetch(url, {
    cache: "no-store",
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Vexion-Token": token } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export function getDeviceId() {
  const k = "vexion_device_id";
  let id = localStorage.getItem(k);
  if (!id) {
    id = `dev_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(k, id);
  }
  return id;
}

export const I18N = {
  en: {
    home: "Home",
    movies: "Movies",
    series: "Web Series",
    tvShows: "TV Shows",
    originals: "Originals",
    genres: "Genres",
    myList: "My List",
    kids: "Kids",
    watchNow: "Watch Now",
    moreInfo: "More Info",
    trending: "Trending Now",
    continueWatching: "Continue Watching",
    recommended: "Recommended For You",
    top10: "Top 10 in India",
  },
  hi: {
    home: "होम",
    movies: "फ़िल्में",
    series: "वेब सीरीज़",
    tvShows: "टीवी शो",
    originals: "ओरिजिनल्स",
    genres: "श्रेणियाँ",
    myList: "मेरी लिस्ट",
    kids: "किड्स",
    watchNow: "अभी देखें",
    moreInfo: "और जानें",
    trending: "ट्रेंडिंग",
    continueWatching: "जारी रखें",
    recommended: "आपके लिए सुझाव",
    top10: "भारत में टॉप 10",
  },
};
