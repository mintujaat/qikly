import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Film, Info, Play, X } from "lucide-react";
import { useOtt } from "../context/OttContext";
import TitleCard from "../components/TitleCard";
import { FALLBACK_POSTER } from "../lib/api";

function Row({ title, items, type = "movie", viewAllTo = "" }) {
  if (!items || !items.length) return null;
  return (
    <section style={{ marginTop: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontFamily: "Outfit, sans-serif" }}>{title}</h2>
        {viewAllTo && (
          <Link to={viewAllTo} style={{ fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>
            See All →
          </Link>
        )}
      </div>
      <div className="ott-row">
        {items.map((item) => (
          <TitleCard key={`${type}-${item.id}`} item={item} type={item._type || type} />
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { movies, series, continueWatching, recommendations, loading, t } = useOtt();
  const [trailerOpen, setTrailerOpen] = useState(false);

  const featured = useMemo(() => movies.find((m) => m.isFeatured) || movies[0] || null, [movies]);
  const top10 = useMemo(() => [...movies].sort((a, b) => (a.trendingRank || 99) - (b.trendingRank || 99)).slice(0, 10), [movies]);
  const trending = useMemo(() => movies.filter((m) => m.isTrending), [movies]);
  const awardWinning = useMemo(() => movies.filter((m) => m.isAwardWinning), [movies]);

  const byGenre = (g) => movies.filter((m) => (m.genres || []).some((x) => x.toLowerCase().includes(g.toLowerCase())));

  if (loading) {
    return (
      <div className="container" style={{ padding: 24 }}>
        <div className="card card-pad muted">Loading VEXION OTT…</div>
      </div>
    );
  }

  return (
    <div className="container">
      {/* Featured Hero Banner */}
      {featured && (
        <section className="ott-hero">
          <img src={featured.heroUrl || featured.posterUrl || FALLBACK_POSTER} alt={featured.title} className="ott-hero-bg" />
          <div className="ott-hero-grad" />
          <div className="ott-hero-content">
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", color: "var(--primary)", marginBottom: 6 }}>
              {featured.isOriginal ? "VEXION ORIGINAL" : "FEATURED TITLE"} • {featured.ageRating} • {featured.videoQuality}
            </div>
            <h1 style={{ margin: "0 0 8px", fontSize: 30, fontFamily: "Outfit, sans-serif", lineHeight: 1.12 }}>
              {featured.title}
            </h1>
            <p className="muted" style={{ margin: "0 0 16px", fontSize: 14, color: "rgba(255,255,255,0.85)" }}>
              {featured.description}
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link to={`/watch/movie/${encodeURIComponent(featured.id)}`} className="btn btn-primary">
                <Play size={16} fill="currentColor" /> {t.watchNow}
              </Link>
              {featured.trailerUrl && (
                <button type="button" className="btn btn-ghost" onClick={() => setTrailerOpen(true)}>
                  <Film size={16} /> Trailer
                </button>
              )}
              <Link to={`/movie/${encodeURIComponent(featured.id)}`} className="btn btn-ghost">
                <Info size={16} /> {t.moreInfo}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Continue Watching */}
      {continueWatching.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontFamily: "Outfit, sans-serif" }}>{t.continueWatching}</h2>
            <Link to="/continue-watching" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>See All →</Link>
          </div>
          <div className="ott-row">
            {continueWatching.map((cw) => (
              <Link
                key={`${cw.type}-${cw.id}`}
                to={`/watch/${cw.type}/${encodeURIComponent(cw.id)}`}
                className="poster-card"
              >
                <div style={{ position: "relative" }}>
                  <img src={cw.posterUrl || FALLBACK_POSTER} alt={cw.title} />
                  <div className="cw-bar"><div className="cw-fill" style={{ width: `${cw.pct}%` }} /></div>
                </div>
                <div className="poster-body">
                  <div className="poster-title">{cw.title}</div>
                  <div className="muted" style={{ fontSize: 11 }}>{cw.pct}% watched</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Top 10 in India */}
      {top10.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontFamily: "Outfit, sans-serif" }}>{t.top10}</h2>
            <Link to="/top-10" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>View Top 10 →</Link>
          </div>
          <div className="ott-row">
            {top10.map((m, idx) => (
              <Link key={m.id} to={`/movie/${encodeURIComponent(m.id)}`} className="top10-card">
                <img src={m.posterUrl || FALLBACK_POSTER} alt={m.title} loading="lazy" />
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.85), transparent 55%)" }} />
                <span className="top10-num">{idx + 1}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Row title={t.trending} items={trending} viewAllTo="/trending" />
      <Row title={t.recommended} items={recommendations} />
      <Row title="Popular Web Series" items={series} type="series" viewAllTo="/series" />
      <Row title="Popular Movies" items={movies} viewAllTo="/movies" />
      <Row title="Award-Winning Cinema" items={awardWinning} />
      <Row title="Action & Adventure" items={byGenre("Action")} viewAllTo="/genres/Action" />
      <Row title="Science Fiction & Thriller" items={byGenre("Science Fiction")} viewAllTo="/genres/Science Fiction" />
      <Row title="Comedy & Family" items={byGenre("Comedy")} viewAllTo="/genres/Comedy" />
      <Row title="Regional Cinema" items={byGenre("Regional")} viewAllTo="/genres/Regional" />

      {/* Trailer Modal */}
      {trailerOpen && featured?.trailerUrl && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,0.85)", display: "grid", placeItems: "center", padding: 16 }}
          onClick={() => setTrailerOpen(false)}
        >
          <div className="card" style={{ width: "100%", maxWidth: 820, overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px" }}>
              <strong>{featured.title} — Official Trailer</strong>
              <button type="button" className="icon-btn" onClick={() => setTrailerOpen(false)}><X size={16} /></button>
            </div>
            <video src={featured.trailerUrl} controls autoPlay playsInline style={{ width: "100%", maxHeight: "70dvh", background: "#000" }} />
          </div>
        </div>
      )}
    </div>
  );
}
