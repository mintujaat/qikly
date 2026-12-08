import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiFetch, I18N, VIEWER_SESSION_KEY, VIEWER_TOKEN_KEY } from "../lib/api";

const OttContext = createContext(null);

const KEYS = {
  myList: "vx_ott_mylist_v1",
  continueWatching: "vx_ott_cw_v1",
  watchHistory: "vx_ott_history_v1",
  prefs: "vx_ott_prefs_v1",
  searches: "vx_ott_searches_v1",
  downloads: "vx_ott_downloads_v1",
};

const DEFAULT_PREFS = {
  language: "en",
  subtitleLang: "en",
  audioLang: "Hindi",
  quality: "auto",
  autoplayPreviews: true,
  autoPlayNext: true,
  removeFinished: true,
  kidsMode: false,
  parentalPin: "",
};

function formatCountdown(ms) {
  if (ms <= 0) return "00m 00s";
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
  if (h > 0) return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  return `${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function readStoredSession() {
  try {
    const raw = JSON.parse(localStorage.getItem(VIEWER_SESSION_KEY) || "null");
    if (raw?.expiresAt && new Date(raw.expiresAt).getTime() > Date.now()) return raw;
  } catch {}
  return null;
}

export function OttProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState("");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [viewerSessionState, setViewerSessionState] = useState(() => readStoredSession());
  const [remainingText, setRemainingText] = useState("");

  const [myList, setMyList] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEYS.myList) || "[]"); } catch { return []; }
  });
  const [continueWatching, setContinueWatching] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEYS.continueWatching) || "[]"); } catch { return []; }
  });
  const [watchHistory, setWatchHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEYS.watchHistory) || "[]"); } catch { return []; }
  });
  const [prefs, setPrefs] = useState(() => {
    try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEYS.prefs) || "{}") }; } catch { return DEFAULT_PREFS; }
  });
  const [searchHistory, setSearchHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEYS.searches) || "[]"); } catch { return []; }
  });
  const [downloads, setDownloads] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KEYS.downloads) || "[]"); } catch { return []; }
  });

  const showToast = useCallback((msg) => setToastMsg(String(msg || "")), []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => { localStorage.setItem(KEYS.myList, JSON.stringify(myList)); }, [myList]);
  useEffect(() => { localStorage.setItem(KEYS.continueWatching, JSON.stringify(continueWatching)); }, [continueWatching]);
  useEffect(() => { localStorage.setItem(KEYS.watchHistory, JSON.stringify(watchHistory)); }, [watchHistory]);
  useEffect(() => { localStorage.setItem(KEYS.prefs, JSON.stringify(prefs)); }, [prefs]);
  useEffect(() => { localStorage.setItem(KEYS.searches, JSON.stringify(searchHistory)); }, [searchHistory]);
  useEffect(() => { localStorage.setItem(KEYS.downloads, JSON.stringify(downloads)); }, [downloads]);

  const refreshOtt = useCallback(async () => {
    try {
      const res = await apiFetch("/api/public/ott");
      setData(res);
      if (res?.viewerSession?.expiresAt) {
        setViewerSessionState(res.viewerSession);
        try { localStorage.setItem(VIEWER_SESSION_KEY, JSON.stringify(res.viewerSession)); } catch {}
      } else if (res?.settings?.accessMode === "code" && !res?.viewerSession) {
        setViewerSessionState(null);
        try {
          localStorage.removeItem(VIEWER_SESSION_KEY);
          localStorage.removeItem(VIEWER_TOKEN_KEY);
        } catch {}
      }
      if (res?.settings?.siteName) document.title = `${res.settings.siteName} — Stream Movies & Series`;
    } catch (e) {
      showToast(e.message || "Could not load catalog.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshOtt();
  }, [refreshOtt]);

  // Live countdown timer & automatic logout when access code expires (no manual Exit button)
  const activeSession = data?.viewerSession || viewerSessionState;
  useEffect(() => {
    const expIso = activeSession?.expiresAt;
    if (!expIso) {
      setRemainingText("");
      return;
    }

    let expiredHandled = false;
    const expMs = new Date(expIso).getTime();

    const tick = () => {
      const diff = expMs - Date.now();
      if (diff <= 0) {
        setRemainingText("00m 00s");
        if (!expiredHandled) {
          expiredHandled = true;
          try {
            localStorage.removeItem(VIEWER_SESSION_KEY);
            localStorage.removeItem(VIEWER_TOKEN_KEY);
          } catch {}
          setViewerSessionState(null);
          apiFetch("/api/code/logout", { method: "POST", body: "{}" }).catch(() => {});
          setData((prev) => (prev ? { ...prev, accessUnlocked: prev?.settings?.accessMode !== "code", viewerSession: null } : prev));
          showToast("Your access code time has expired.");
          if (!location.pathname.startsWith("/admin") && location.pathname !== "/access" && location.pathname !== "/get-code") {
            navigate("/access", { replace: true });
          }
        }
      } else {
        setRemainingText(formatCountdown(diff));
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeSession?.expiresAt, location.pathname, navigate, showToast]);

  const allMovies = useMemo(() => {
    const list = data?.movies || [];
    return prefs.kidsMode ? list.filter((m) => m.isKids) : list;
  }, [data, prefs.kidsMode]);

  const allSeries = useMemo(() => {
    const list = data?.series || [];
    return prefs.kidsMode ? list.filter((s) => s.isKids) : list;
  }, [data, prefs.kidsMode]);

  const toggleMyList = useCallback((type, item) => {
    setMyList((prev) => {
      const exists = prev.some((x) => x.id === item.id && x.type === type);
      showToast(exists ? "Removed from My List" : "Added to My List");
      if (exists) return prev.filter((x) => !(x.id === item.id && x.type === type));
      return [{ type, id: item.id, title: item.title, posterUrl: item.posterUrl, genres: item.genres || [] }, ...prev];
    });
  }, [showToast]);

  const isInMyList = useCallback((type, id) => myList.some((x) => x.id === id && x.type === type), [myList]);

  const saveProgress = useCallback(({ type, id, title, posterUrl, seriesId = "", episodeLabel = "", currentTime = 0, duration = 0, genres = [] }) => {
    const pct = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;
    setContinueWatching((prev) => {
      const filtered = prev.filter((x) => !(x.id === id && x.type === type));
      if (prefs.removeFinished && pct >= 95) return filtered;
      return [{ type, id, title, posterUrl, seriesId, episodeLabel, currentTime, duration, pct, genres, updatedAt: Date.now() }, ...filtered].slice(0, 20);
    });
    setWatchHistory((prev) => [{ type, id, title, posterUrl, genres, watchedAt: Date.now() }, ...prev.filter((x) => !(x.id === id && x.type === type))].slice(0, 30));
  }, [prefs.removeFinished]);

  const removeContinueWatching = useCallback((type, id) => {
    setContinueWatching((prev) => prev.filter((x) => !(x.id === id && x.type === type)));
  }, []);

  const recordSearch = useCallback((term) => {
    const t = String(term || "").trim();
    if (!t) return;
    setSearchHistory((prev) => [t, ...prev.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 10));
  }, []);

  const recommendations = useMemo(() => {
    const favGenres = new Set();
    [...watchHistory, ...myList].forEach((item) => (item.genres || []).forEach((g) => favGenres.add(g)));
    const combined = [...allMovies.map((m) => ({ ...m, _type: "movie" })), ...allSeries.map((s) => ({ ...s, _type: "series" }))];
    if (!favGenres.size) return combined.filter((x) => x.isTrending || x.isFeatured).slice(0, 8);
    return combined.filter((x) => (x.genres || []).some((g) => favGenres.has(g))).slice(0, 8);
  }, [watchHistory, myList, allMovies, allSeries]);

  const t = I18N[prefs.language] || I18N.en;

  const value = {
    data,
    settings: data?.settings || {},
    categories: data?.categories || [],
    announcements: data?.announcements || [],
    plans: data?.plans || [],
    razorpayKeyId: data?.razorpayKeyId || "",
    accessUnlocked: !!activeSession || (!!data && data?.settings?.accessMode !== "code"),
    viewerSession: activeSession,
    setViewerSessionState,
    remainingText,
    movies: allMovies,
    series: allSeries,
    loading,
    myList,
    toggleMyList,
    isInMyList,
    continueWatching,
    saveProgress,
    removeContinueWatching,
    watchHistory,
    recommendations,
    prefs,
    setPrefs,
    searchHistory,
    recordSearch,
    clearSearchHistory: () => setSearchHistory([]),
    downloads,
    setDownloads,
    toastMsg,
    showToast,
    refreshOtt,
    t,
    installPrompt,
    triggerInstall: async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      setInstallPrompt(null);
    },
  };

  return <OttContext.Provider value={value}>{children}</OttContext.Provider>;
}

export function useOtt() {
  const ctx = useContext(OttContext);
  if (!ctx) throw new Error("useOtt must be used inside OttProvider");
  return ctx;
}
