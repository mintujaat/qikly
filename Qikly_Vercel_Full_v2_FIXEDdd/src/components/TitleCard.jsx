import React from "react";
import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { useOtt } from "../context/OttContext";
import { FALLBACK_POSTER } from "../lib/api";

export default function TitleCard({ item, type = "movie", progressPct = 0 }) {
  const { isInMyList, toggleMyList } = useOtt();
  const saved = isInMyList(type, item.id);
  const href = type === "series" ? `/series/${encodeURIComponent(item.id)}` : `/movie/${encodeURIComponent(item.id)}`;

  return (
    <div className="poster-card">
      <Link to={href} style={{ position: "relative", display: "block" }}>
        <img src={item.posterUrl || FALLBACK_POSTER} alt={item.title} loading="lazy" />
        {progressPct > 0 && (
          <div className="cw-bar">
            <div className="cw-fill" style={{ width: `${progressPct}%` }} />
          </div>
        )}
      </Link>
      <button
        type="button"
        onClick={() => toggleMyList(type, item)}
        style={{
          position: "absolute",
          top: 7,
          right: 7,
          width: 28,
          height: 28,
          borderRadius: 999,
          border: "none",
          background: saved ? "var(--primary)" : "rgba(0,0,0,0.68)",
          color: "#fff",
          display: "grid",
          placeItems: "center",
        }}
        aria-label="Toggle My List"
      >
        {saved ? <Check size={14} /> : <Plus size={14} />}
      </button>
      <div className="poster-body">
        <Link to={href} className="poster-title" style={{ display: "block" }}>
          {item.title}
        </Link>
        <div className="muted" style={{ fontSize: 11 }}>
          {item.releaseYear || "2026"} • {item.ageRating || "U/A"}
        </div>
      </div>
    </div>
  );
}
