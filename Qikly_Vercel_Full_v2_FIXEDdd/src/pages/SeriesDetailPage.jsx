import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Play, Plus } from "lucide-react";
import { useOtt } from "../context/OttContext";
import { FALLBACK_POSTER } from "../lib/api";

export default function SeriesDetailPage() {
  const { id, seasonNum } = useParams();
  const { series, continueWatching, isInMyList, toggleMyList } = useOtt();
  const show = series.find((s) => s.id === decodeURIComponent(id || ""));

  const seasons = useMemo(() => {
    if (!show) return [1];
    const set = new Set((show.episodes || []).map((e) => e.seasonNumber || 1));
    return set.size ? Array.from(set).sort((a, b) => a - b) : [1];
  }, [show]);

  const [activeSeason, setActiveSeason] = useState(Number(seasonNum) || seasons[0] || 1);

  if (!show) {
    return (
      <div className="container" style={{ padding: 24 }}>
        <div className="card card-pad">Series not found.</div>
      </div>
    );
  }

  const eps = (show.episodes || []).filter((e) => (e.seasonNumber || 1) === activeSeason);
  const saved = isInMyList("series", show.id);

  return (
    <div className="container">
      <section className="ott-hero">
        <img src={show.bannerUrl || show.posterUrl || FALLBACK_POSTER} alt={show.title} className="ott-hero-bg" />
        <div className="ott-hero-grad" />
        <div className="ott-hero-content">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--primary)", marginBottom: 6 }}>
            WEB SERIES • {show.releaseYear} • {show.ageRating}
          </div>
          <h1 style={{ margin: "0 0 8px", fontSize: 30, fontFamily: "Outfit, sans-serif" }}>{show.title}</h1>
          <p style={{ margin: "0 0 16px", fontSize: 14, color: "rgba(255,255,255,0.86)" }}>{show.description}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {eps[0] && (
              <Link to={`/watch/episode/${encodeURIComponent(eps[0].id)}`} className="btn btn-primary">
                <Play size={16} fill="currentColor" /> Play S{activeSeason} E{eps[0].episodeNumber}
              </Link>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => toggleMyList("series", show)}>
              {saved ? <><Check size={16} /> In My List</> : <><Plus size={16} /> My List</>}
            </button>
          </div>
        </div>
      </section>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 22, marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 19, fontFamily: "Outfit, sans-serif" }}>Episodes</h2>
        <select className="select" style={{ width: "auto" }} value={activeSeason} onChange={(e) => setActiveSeason(Number(e.target.value))}>
          {seasons.map((s) => <option key={s} value={s}>Season {s}</option>)}
        </select>
      </div>

      <div className="form-stack">
        {eps.map((ep) => {
          const prog = continueWatching.find((c) => c.type === "episode" && c.id === ep.id);
          return (
            <Link key={ep.id} to={`/watch/episode/${encodeURIComponent(ep.id)}`} className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div style={{ position: "relative", width: 130, flexShrink: 0, borderRadius: 8, overflow: "hidden" }}>
                <img src={ep.thumbnailUrl || show.posterUrl || FALLBACK_POSTER} alt={ep.title} style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover" }} />
                {prog?.pct > 0 && <div className="cw-bar"><div className="cw-fill" style={{ width: `${prog.pct}%` }} /></div>}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ fontSize: 14.5 }}>{ep.episodeNumber}. {ep.title}</strong>
                <div className="muted" style={{ fontSize: 12 }}>{ep.duration}</div>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 12.5 }}>{ep.description}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
