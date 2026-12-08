import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, KeyRound, RefreshCw } from "lucide-react";
import { useOtt } from "../context/OttContext";
import AdvancedPlayer from "../components/AdvancedPlayer";
import { apiFetch, FALLBACK_POSTER } from "../lib/api";

export default function WatchPlayerPage() {
  const { type = "movie", id } = useParams();
  const navigate = useNavigate();
  const { movies, series, accessUnlocked, continueWatching, saveProgress, prefs, showToast } = useOtt();

  const [streamUrl, setStreamUrl] = useState("");
  const [streamError, setStreamError] = useState("");
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);

  const meta = useMemo(() => {
    if (type === "episode") {
      for (const s of series) {
        const idx = (s.episodes || []).findIndex((e) => e.id === id);
        if (idx >= 0) {
          const ep = s.episodes[idx];
          const nextEp = s.episodes[idx + 1] || null;
          return {
            title: `${s.title} — S${ep.seasonNumber}E${ep.episodeNumber}: ${ep.title}`,
            poster: ep.thumbnailUrl || s.posterUrl,
            description: ep.description,
            genres: s.genres || [],
            audioLanguages: s.audioLanguages || ["Hindi", "English"],
            subtitles: ep.subtitleTracks || [],
            introStart: ep.introStart || 0,
            introEnd: ep.introEnd || 0,
            recapEnd: ep.recapEnd || 0,
            nextEpisode: nextEp,
          };
        }
      }
      return null;
    }
    const m = movies.find((x) => x.id === id);
    if (!m) return null;
    return {
      title: m.title,
      poster: m.landscapeUrl || m.posterUrl,
      description: m.description,
      genres: m.genres || [],
      audioLanguages: m.audioLanguages || ["Hindi", "English"],
      subtitles: m.subtitleTracks || [],
      introStart: 0,
      introEnd: 0,
      recapEnd: 0,
      nextEpisode: null,
    };
  }, [type, id, movies, series]);

  const [savedProgress, setSavedProgress] = useState(0);
  useEffect(() => {
    const found = continueWatching.find((c) => c.type === type && c.id === id);
    setSavedProgress(found?.currentTime || 0);
  }, [type, id]);

  const loadStream = useCallback(() => {
    if (!accessUnlocked) {
      setLocked(true);
      setLoading(false);
      return;
    }
    setLocked(false);
    setLoading(true);
    setStreamError("");
    apiFetch(`/api/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}`)
      .then((r) => {
        if (!r.streamUrl) throw new Error("No video URL returned from server.");
        setStreamUrl(r.streamUrl);
      })
      .catch((err) => {
        if (err.message.toLowerCase().includes("access code")) {
          setLocked(true);
        } else {
          setStreamError(err.message || "Could not load video stream.");
          showToast(err.message);
        }
      })
      .finally(() => setLoading(false));
  }, [type, id, accessUnlocked, showToast]);

  useEffect(() => {
    loadStream();
  }, [loadStream]);

  if (locked) {
    return (
      <div className="container" style={{ maxWidth: 460, paddingTop: 32 }}>
        <div className="card card-pad" style={{ textAlign: "center", padding: 28 }}>
          <KeyRound size={42} style={{ margin: "0 auto 10px", color: "var(--primary)" }} />
          <h2 style={{ margin: "0 0 8px" }}>Access Code Required</h2>
          <p className="muted" style={{ fontSize: 13.5, margin: "0 0 18px" }}>
            Enter your access code or purchase an instant pass to stream this title.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Link to="/access" className="btn btn-primary">Enter Code</Link>
            <Link to="/get-code" className="btn btn-ghost">Buy Code</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 14 }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 12 }}>
        <ArrowLeft size={15} /> Back
      </button>

      {loading ? (
        <div className="vx-player-box" style={{ display: "grid", placeItems: "center" }}>
          <span className="muted">Loading adaptive stream…</span>
        </div>
      ) : streamError ? (
        <div className="vx-player-box" style={{ display: "grid", placeItems: "center", padding: 20, textAlign: "center" }}>
          <div>
            <strong style={{ color: "var(--primary)", display: "block", marginBottom: 6 }}>Stream Error</strong>
            <div className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{streamError}</div>
            <button type="button" className="btn btn-primary btn-sm" onClick={loadStream}>
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        </div>
      ) : (
        <AdvancedPlayer
          src={streamUrl}
          poster={meta?.poster || FALLBACK_POSTER}
          title={meta?.title || "VEXION Player"}
          subtitles={meta?.subtitles || []}
          audioLanguages={meta?.audioLanguages || []}
          resumeTime={savedProgress}
          introStart={meta?.introStart || 0}
          introEnd={meta?.introEnd || 0}
          recapEnd={meta?.recapEnd || 0}
          hasNextEpisode={!!meta?.nextEpisode}
          onNextEpisode={() => meta?.nextEpisode && navigate(`/watch/episode/${encodeURIComponent(meta.nextEpisode.id)}`)}
          onRetry={loadStream}
          onProgress={(ct, dur) => {
            if (meta) {
              saveProgress({
                type,
                id,
                title: meta.title,
                posterUrl: meta.poster,
                currentTime: ct,
                duration: dur,
                genres: meta.genres,
              });
            }
          }}
          onEnded={() => {
            apiFetch("/api/analytics/watch", {
              method: "POST",
              body: JSON.stringify({ contentType: type, contentId: id, completed: true }),
            }).catch(() => {});
            if (prefs.autoPlayNext && meta?.nextEpisode) {
              navigate(`/watch/episode/${encodeURIComponent(meta.nextEpisode.id)}`);
            }
          }}
        />
      )}

      {meta && (
        <div style={{ marginTop: 14 }}>
          <h1 style={{ margin: "0 0 6px", fontSize: 22, fontFamily: "Outfit, sans-serif" }}>{meta.title}</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>{meta.description}</p>
        </div>
      )}
    </div>
  );
}
