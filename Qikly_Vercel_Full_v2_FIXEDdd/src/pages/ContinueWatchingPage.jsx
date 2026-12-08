import React from "react";
import { Link } from "react-router-dom";
import { Play, Trash2 } from "lucide-react";
import { useOtt } from "../context/OttContext";
import { FALLBACK_POSTER } from "../lib/api";

export default function ContinueWatchingPage() {
  const { continueWatching, removeContinueWatching } = useOtt();

  return (
    <div className="container" style={{ paddingTop: 16 }}>
      <h1 style={{ margin: "0 0 14px", fontSize: 24, fontFamily: "Outfit, sans-serif" }}>Continue Watching</h1>
      {!continueWatching.length ? (
        <div className="card card-pad muted" style={{ textAlign: "center", padding: 36 }}>
          No in-progress titles yet. Start watching any movie or episode!
        </div>
      ) : (
        <div className="ott-grid">
          {continueWatching.map((cw) => (
            <div key={`${cw.type}-${cw.id}`} className="poster-card">
              <Link to={`/watch/${cw.type}/${encodeURIComponent(cw.id)}`} style={{ position: "relative", display: "block" }}>
                <img src={cw.posterUrl || FALLBACK_POSTER} alt={cw.title} />
                <div className="cw-bar"><div className="cw-fill" style={{ width: `${cw.pct}%` }} /></div>
              </Link>
              <div className="poster-body">
                <div className="poster-title">{cw.title}</div>
                <div className="muted" style={{ fontSize: 11, marginBottom: 8 }}>{cw.pct}% watched</div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Link to={`/watch/${cw.type}/${encodeURIComponent(cw.id)}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                    <Play size={12} /> Resume
                  </Link>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => removeContinueWatching(cw.type, cw.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
