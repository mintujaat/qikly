import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Search, X } from "lucide-react";
import VideoPlayer from "../components/VideoPlayer";
import { apiFetch, FALLBACK_POSTER } from "../lib/api";

export default function WatchPage({ showToast }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [movies, setMovies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [session, setSession] = useState(null);
  const [query, setQuery] = useState("");
  const [activeMovie, setActiveMovie] = useState(null);
  const [streamUrl, setStreamUrl] = useState("");
  const [loadingStream, setLoadingStream] = useState(false);

  useEffect(() => {
    apiFetch("/api/movies")
      .then((d) => {
        setMovies(d.movies || []);
        setCategories(d.categories || []);
        setSession(d.session || null);
        if (d.movies?.length) selectMovie(d.movies[0]);
      })
      .catch(() => {
        navigate("/", { replace: true });
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  async function selectMovie(m) {
    setActiveMovie(m);
    setLoadingStream(true);
    setStreamUrl("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const r = await apiFetch(`/api/movies/${encodeURIComponent(m.id)}/stream`);
      setStreamUrl(r.streamUrl);
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoadingStream(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return movies;
    return movies.filter((m) => `${m.title} ${m.category} ${m.description}`.toLowerCase().includes(q));
  }, [movies, query]);

  const trending = useMemo(() => {
    return [...filtered]
      .filter((m) => m.trendingRank > 0)
      .sort((a, b) => a.trendingRank - b.trendingRank)
      .slice(0, 10);
  }, [filtered]);

  const groupedCategories = useMemo(() => {
    const map = new Map();
    categories.forEach((c) => map.set(c.name, []));
    filtered.forEach((m) => {
      const cat = m.category || "Featured";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push(m);
    });
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [categories, filtered]);

  async function handleLogout() {
    await apiFetch("/api/code/logout", { method: "POST", body: "{}" }).catch(() => {});
    navigate("/", { replace: true });
  }

  if (loading) {
    return (
      <div className="gate-wrap">
        <div className="gate-center muted">Loading private cinema…</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100dvh", paddingBottom: 48 }}>
      <header className="vx-header">
        <div className="container vx-header-inner">
          <div className="vx-logo">
            VEX<span>ION</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {session?.expiresAt && (
              <span className="muted" style={{ fontSize: 11.5, display: "none" }}>
                Code: {session.code}
              </span>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
              <LogOut size={14} /> Exit
            </button>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: 14 }}>
        {/* Custom Video Player */}
        {activeMovie && (
          <section style={{ marginBottom: 20 }}>
            {loadingStream ? (
              <div className="vx-player-box" style={{ display: "grid", placeItems: "center" }}>
                <span className="muted">Loading secure stream…</span>
              </div>
            ) : (
              <VideoPlayer src={streamUrl} poster={activeMovie.posterUrl || FALLBACK_POSTER} title={activeMovie.title} />
            )}
            <div style={{ marginTop: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ margin: 0, fontSize: 20, fontFamily: "Outfit, sans-serif" }}>{activeMovie.title}</h1>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--primary)", background: "rgba(229,9,20,0.14)", padding: "3px 8px", borderRadius: 999 }}>
                  {activeMovie.category}
                </span>
                {activeMovie.duration && <span className="muted" style={{ fontSize: 12 }}>{activeMovie.duration}</span>}
              </div>
              {activeMovie.description && (
                <p className="muted" style={{ margin: "6px 0 0", fontSize: 13.5 }}>{activeMovie.description}</p>
              )}
            </div>
          </section>
        )}

        {/* Search Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: "4px 12px",
            marginBottom: 18,
          }}
        >
          <Search size={16} className="muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies or categories…"
            style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", padding: "8px 0" }}
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} style={{ background: "none", border: "none", color: "var(--muted)" }}>
              <X size={16} />
            </button>
          )}
        </div>

        {/* Trending Top 10 */}
        {trending.length > 0 && (
          <section style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: 17, fontFamily: "Outfit, sans-serif", margin: "0 0 10px" }}>Trending Now</h2>
            <div className="cinema-row">
              {trending.map((m, idx) => (
                <div key={m.id} className="trend-card" onClick={() => selectMovie(m)}>
                  <img src={m.posterUrl || FALLBACK_POSTER} alt={m.title} loading="lazy" />
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent 55%)" }} />
                  <span className="trend-rank">{idx + 1}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Category Rows */}
        {!movies.length ? (
          <div className="card card-pad muted" style={{ textAlign: "center", padding: 36 }}>
            No movies uploaded yet. Add movies from the Admin Panel or Telegram Bot!
          </div>
        ) : (
          groupedCategories.map(([catName, list]) => (
            <section key={catName} style={{ marginBottom: 22 }}>
              <h2 style={{ fontSize: 17, fontFamily: "Outfit, sans-serif", margin: "0 0 10px" }}>{catName}</h2>
              <div className="cinema-row">
                {list.map((m) => (
                  <div key={m.id} className="movie-card" onClick={() => selectMovie(m)}>
                    <img src={m.posterUrl || FALLBACK_POSTER} alt={m.title} loading="lazy" />
                    <div className="movie-card-body">
                      <div className="movie-card-title">{m.title}</div>
                      <div className="muted" style={{ fontSize: 11.5 }}>{m.duration || m.category}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}
      </main>
    </div>
  );
}
