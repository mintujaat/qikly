import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, Film, Play, Plus, Star, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useOtt } from "../context/OttContext";
import TitleCard from "../components/TitleCard";
import { apiFetch, FALLBACK_POSTER, getDeviceId } from "../lib/api";

export default function MovieDetailPage() {
  const { id } = useParams();
  const { movies, isInMyList, toggleMyList, showToast } = useOtt();
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [ratings, setRatings] = useState([]);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState("");

  const movie = movies.find((m) => m.id === decodeURIComponent(id || ""));

  useEffect(() => {
    if (!movie) return;
    apiFetch(`/api/ratings/${encodeURIComponent(movie.id)}`).then((d) => setRatings(d.ratings || [])).catch(() => {});
    window.scrollTo(0, 0);
  }, [movie?.id]);

  if (!movie) {
    return (
      <div className="container" style={{ padding: 24 }}>
        <div className="card card-pad">Movie not found. <Link to="/" style={{ color: "var(--primary)" }}>Go Home</Link></div>
      </div>
    );
  }

  const saved = isInMyList("movie", movie.id);
  const similar = movies.filter((m) => m.id !== movie.id && (m.genres || []).some((g) => (movie.genres || []).includes(g))).slice(0, 5);

  async function submitFeedback(reaction = "", starVal = 0) {
    try {
      await apiFetch("/api/ratings", {
        method: "POST",
        body: JSON.stringify({
          contentType: "movie",
          contentId: movie.id,
          deviceId: getDeviceId(),
          reaction,
          stars: starVal || stars,
          comment,
        }),
      });
      setComment("");
      showToast("Feedback saved!");
      const d = await apiFetch(`/api/ratings/${encodeURIComponent(movie.id)}`);
      setRatings(d.ratings || []);
    } catch (e) {
      showToast(e.message);
    }
  }

  return (
    <div className="container">
      <section className="ott-hero">
        <img src={movie.heroUrl || movie.posterUrl || FALLBACK_POSTER} alt={movie.title} className="ott-hero-bg" />
        <div className="ott-hero-grad" />
        <div className="ott-hero-content">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--primary)", marginBottom: 6 }}>
            {movie.releaseYear} • {movie.duration} • {movie.ageRating} • {movie.videoQuality}
            {movie.imdbRating ? ` • ★ ${movie.imdbRating}` : ""}
          </div>
          <h1 style={{ margin: "0 0 8px", fontSize: 30, fontFamily: "Outfit, sans-serif" }}>{movie.title}</h1>
          <p style={{ margin: "0 0 16px", fontSize: 14, color: "rgba(255,255,255,0.86)" }}>{movie.description}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link to={`/watch/movie/${encodeURIComponent(movie.id)}`} className="btn btn-primary">
              <Play size={16} fill="currentColor" /> Play Movie
            </Link>
            {movie.trailerUrl && (
              <button type="button" className="btn btn-ghost" onClick={() => setTrailerOpen(true)}>
                <Film size={16} /> Trailer
              </button>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => toggleMyList("movie", movie)}>
              {saved ? <><Check size={16} /> In My List</> : <><Plus size={16} /> My List</>}
            </button>
            <button type="button" className="icon-btn" onClick={() => submitFeedback("like", 5)} aria-label="Like"><ThumbsUp size={16} /></button>
            <button type="button" className="icon-btn" onClick={() => submitFeedback("dislike", 1)} aria-label="Dislike"><ThumbsDown size={16} /></button>
          </div>
        </div>
      </section>

      <div className="card card-pad" style={{ marginTop: 18, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
        <div><div className="muted" style={{ fontSize: 12 }}>Genres</div><strong>{(movie.genres || []).join(", ")}</strong></div>
        <div><div className="muted" style={{ fontSize: 12 }}>Audio Languages</div><strong>{(movie.audioLanguages || [movie.language]).join(", ")}</strong></div>
        <div><div className="muted" style={{ fontSize: 12 }}>Director</div><strong>{movie.director || "VEXION Studios"}</strong></div>
        <div><div className="muted" style={{ fontSize: 12 }}>Cast</div><strong>{(movie.castMembers || []).join(", ") || "Featured Cast"}</strong></div>
        <div><div className="muted" style={{ fontSize: 12 }}>Production / License</div><strong>{movie.production || movie.licenseInfo}</strong></div>
      </div>

      {/* Device-Side Ratings & Feedback */}
      <section style={{ marginTop: 22 }}>
        <h2 style={{ fontSize: 18, fontFamily: "Outfit, sans-serif", marginBottom: 10 }}>Audience Feedback</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
          <form
            onSubmit={(e) => { e.preventDefault(); submitFeedback("like", stars); }}
            className="card card-pad form-stack"
          >
            <strong>Rate This Title</strong>
            <select className="select" value={stars} onChange={(e) => setStars(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} Stars</option>)}
            </select>
            <textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write your thoughts…" />
            <button type="submit" className="btn btn-primary btn-sm">Submit Feedback</button>
          </form>

          <div className="form-stack">
            {!ratings.length ? (
              <div className="card card-pad muted">No audience feedback yet.</div>
            ) : (
              ratings.map((r) => (
                <div key={r.id} className="card card-pad">
                  <div style={{ color: "var(--warning)", fontWeight: 700, fontSize: 13 }}>
                    <Star size={12} fill="currentColor" style={{ display: "inline" }} /> {r.stars || 5}/5
                  </div>
                  {r.comment && <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{r.comment}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {similar.length > 0 && (
        <section style={{ marginTop: 26 }}>
          <h2 style={{ fontSize: 18, fontFamily: "Outfit, sans-serif", marginBottom: 10 }}>More Like This</h2>
          <div className="ott-grid">
            {similar.map((m) => <TitleCard key={m.id} item={m} type="movie" />)}
          </div>
        </section>
      )}

      {trailerOpen && movie.trailerUrl && (
        <div style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,0.85)", display: "grid", placeItems: "center", padding: 16 }} onClick={() => setTrailerOpen(false)}>
          <div className="card" style={{ width: "100%", maxWidth: 820, overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px" }}>
              <strong>{movie.title} — Trailer</strong>
              <button type="button" className="icon-btn" onClick={() => setTrailerOpen(false)}><X size={16} /></button>
            </div>
            <video src={movie.trailerUrl} controls autoPlay playsInline style={{ width: "100%", maxHeight: "70dvh", background: "#000" }} />
          </div>
        </div>
      )}
    </div>
  );
}
