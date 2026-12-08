import React, { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatDuration } from "../lib/api";

export default function AdvancedPlayer({
  src,
  poster,
  title,
  subtitles = [],
  audioLanguages = [],
  resumeTime = 0,
  introStart = 0,
  introEnd = 0,
  recapEnd = 0,
  hasNextEpisode = false,
  onNextEpisode,
  onProgress,
  onEnded,
  onRetry,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const hideTimer = useRef(null);
  const lastTapRef = useRef(0);
  const resumeRef = useRef(resumeTime);
  const lastSavedSecRef = useRef(-10);
  resumeRef.current = resumeTime;

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [qualities, setQualities] = useState([]);
  const [selectedQuality, setSelectedQuality] = useState(-1); // -1 = Auto
  const [activeSub, setActiveSub] = useState("off");
  const [activeAudio, setActiveAudio] = useState(audioLanguages[0] || "Hindi");
  const [showControls, setShowControls] = useState(true);
  const [isFs, setIsFs] = useState(false);

  const validSubtitles = (subtitles || []).filter((s) => s && s.url);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (!src) {
      setBuffering(false);
      setErrorMsg("Video stream URL is missing for this title.");
      return;
    }

    setErrorMsg("");
    setBuffering(true);
    setQualities([]);
    setSelectedQuality(-1);

    if (src.includes(".m3u8") && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(src);
      hls.attachMedia(v);
      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        const levels = (data.levels || []).map((lvl, idx) => ({
          idx,
          label: lvl.height ? `${lvl.height}p` : `Level ${idx + 1}`,
        }));
        setQualities(levels);
        setBuffering(false);
        if (resumeRef.current > 5) v.currentTime = resumeRef.current;
      });
      hls.on(Hls.Events.ERROR, (_, errData) => {
        if (errData.fatal) {
          setBuffering(false);
          setErrorMsg("HLS stream unavailable or blocked by CORS.");
        }
      });
    } else {
      v.src = src;
      v.load();
      const onLoaded = () => {
        setBuffering(false);
        if (resumeRef.current > 5 && v.duration > resumeRef.current) v.currentTime = resumeRef.current;
      };
      v.addEventListener("loadedmetadata", onLoaded, { once: true });
      v.addEventListener("canplay", () => setBuffering(false), { once: true });
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [src]);

  useEffect(() => {
    function onKey(e) {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      else if (e.code === "ArrowRight") skip(10);
      else if (e.code === "ArrowLeft") skip(-10);
      else if (e.key === "f" || e.key === "F") toggleFullscreen();
      else if (e.key === "m" || e.key === "M") toggleMute();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function bumpControls() {
    setShowControls(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setShowControls(false);
    }, 3200);
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch((err) => {
        setBuffering(false);
        setErrorMsg(err?.message || "Unable to start playback. Check video format or R2 CORS.");
      });
    } else {
      v.pause();
    }
    bumpControls();
  }

  function skip(delta) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
    bumpControls();
  }

  function handleVideoTap(e) {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX || rect.width / 2;
      skip(x < rect.left + rect.width / 2 ? -10 : 10);
    } else {
      togglePlay();
    }
    lastTapRef.current = now;
  }

  function changeQuality(idx) {
    setSelectedQuality(idx);
    if (hlsRef.current) hlsRef.current.currentLevel = idx;
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  }

  function toggleFullscreen() {
    const el = containerRef.current;
    const v = videoRef.current;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFs(false);
    } else if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
      setIsFs(true);
    } else if (v?.webkitEnterFullscreen) {
      v.webkitEnterFullscreen();
    }
  }

  const showSkipIntro = introEnd > introStart && currentTime >= introStart && currentTime <= introEnd;
  const showSkipRecap = recapEnd > 0 && currentTime > 0 && currentTime <= recapEnd;

  return (
    <div ref={containerRef} className="vx-player-box" onMouseMove={bumpControls} onTouchStart={bumpControls}>
      <video
        ref={videoRef}
        poster={poster}
        playsInline
        preload="metadata"
        controlsList="nodownload"
        className="vx-player-video"
        onClick={handleVideoTap}
        onPlay={() => { setPlaying(true); setBuffering(false); setErrorMsg(""); }}
        onPause={() => { setPlaying(false); setShowControls(true); }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onError={() => {
          setBuffering(false);
          setErrorMsg("Video unavailable or format unsupported on this browser.");
        }}
        onTimeUpdate={(e) => {
          const ct = e.currentTarget.currentTime;
          const dur = e.currentTarget.duration || 0;
          setCurrentTime(ct);
          setDuration(dur);
          if (onProgress && ct >= 2 && Math.floor(ct) - lastSavedSecRef.current >= 5) {
            lastSavedSecRef.current = Math.floor(ct);
            onProgress(ct, dur);
          }
        }}
        onEnded={() => { if (onEnded) onEnded(); }}
      >
        {validSubtitles.map((sub) => (
          <track
            key={sub.lang}
            kind="subtitles"
            srcLang={sub.lang}
            label={sub.label}
            src={sub.url}
            default={activeSub === sub.lang}
          />
        ))}
      </video>

      {buffering && !errorMsg && (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none", background: "rgba(0,0,0,0.35)" }}>
          <span style={{ fontSize: 13, fontWeight: 700, background: "rgba(0,0,0,0.7)", padding: "6px 12px", borderRadius: 999 }}>
            Loading stream…
          </span>
        </div>
      )}

      {errorMsg && (
        <div style={{ position: "absolute", inset: 0, zIndex: 10, display: "grid", placeItems: "center", background: "rgba(0,0,0,0.88)", padding: 20, textAlign: "center" }}>
          <div>
            <strong style={{ color: "var(--primary)", display: "block", marginBottom: 6 }}>Video Unavailable</strong>
            <div className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{errorMsg}</div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setErrorMsg("");
                if (onRetry) onRetry();
                else if (videoRef.current && src) {
                  videoRef.current.load();
                  videoRef.current.play().catch(() => {});
                }
              }}
            >
              Retry Stream
            </button>
          </div>
        </div>
      )}

      {(showSkipIntro || showSkipRecap) && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ position: "absolute", right: 14, bottom: 76, zIndex: 6, background: "rgba(0,0,0,0.8)" }}
          onClick={() => skip((showSkipIntro ? introEnd : recapEnd) - currentTime + 1)}
        >
          {showSkipIntro ? "Skip Intro" : "Skip Recap"} →
        </button>
      )}

      <div
        className="vx-player-overlay"
        style={{ opacity: showControls || !playing ? 1 : 0, pointerEvents: showControls || !playing ? "auto" : "none" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <strong style={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</strong>
          <span style={{ fontSize: 10.5, fontWeight: 800, color: "var(--primary)", flexShrink: 0 }}>VEXION ADAPTIVE</span>
        </div>

        {/* Center tap zone & big play button */}
        <div
          onClick={handleVideoTap}
          style={{ flex: 1, display: "grid", placeItems: "center", cursor: "pointer", minHeight: 54 }}
        >
          {!playing && !errorMsg && (
            <button
              type="button"
              aria-label="Play Video"
              onClick={(e) => { e.stopPropagation(); togglePlay(); }}
              style={{
                width: 58,
                height: 58,
                borderRadius: 999,
                border: "2px solid rgba(255,255,255,0.28)",
                background: "rgba(229, 9, 20, 0.92)",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                boxShadow: "0 8px 28px rgba(0,0,0,0.55)",
              }}
            >
              <Play size={24} fill="currentColor" style={{ marginLeft: 2 }} />
            </button>
          )}
        </div>

        <div onClick={(e) => e.stopPropagation()}>
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => {
              const t = Number(e.target.value);
              if (videoRef.current) videoRef.current.currentTime = t;
              setCurrentTime(t);
            }}
            className="vx-seek"
          />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 5, marginTop: 6, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <button type="button" className="vx-ctrl-btn play" onClick={togglePlay}>
                {playing ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button type="button" className="vx-ctrl-btn" onClick={() => skip(-10)}><RotateCcw size={12} /> 10s</button>
              <button type="button" className="vx-ctrl-btn" onClick={() => skip(10)}>10s <RotateCw size={12} /></button>
              <span style={{ fontSize: 11 }}>{formatDuration(currentTime)} / {formatDuration(duration)}</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
              {hasNextEpisode && onNextEpisode && (
                <button type="button" className="vx-ctrl-btn" onClick={onNextEpisode}>
                  <SkipForward size={12} /> Next Ep
                </button>
              )}

              <select
                value={speed}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setSpeed(s);
                  if (videoRef.current) videoRef.current.playbackRate = s;
                }}
                className="vx-ctrl-btn"
                aria-label="Playback Speed"
              >
                {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                  <option key={sp} value={sp} style={{ background: "#111" }}>{sp}x</option>
                ))}
              </select>

              <select
                value={selectedQuality}
                onChange={(e) => changeQuality(Number(e.target.value))}
                className="vx-ctrl-btn"
                aria-label="Video Quality"
              >
                <option value={-1} style={{ background: "#111" }}>Auto</option>
                {qualities.length ? (
                  qualities.map((q) => <option key={q.idx} value={q.idx} style={{ background: "#111" }}>{q.label}</option>)
                ) : (
                  ["360p", "480p", "720p HD", "1080p", "4K"].map((q, i) => (
                    <option key={q} value={i} style={{ background: "#111" }}>{q}</option>
                  ))
                )}
              </select>

              {audioLanguages.length > 0 && (
                <select value={activeAudio} onChange={(e) => setActiveAudio(e.target.value)} className="vx-ctrl-btn" aria-label="Audio">
                  {audioLanguages.map((lang) => <option key={lang} value={lang} style={{ background: "#111" }}>{lang}</option>)}
                </select>
              )}

              {validSubtitles.length > 0 && (
                <button
                  type="button"
                  className="vx-ctrl-btn"
                  onClick={() => setActiveSub((s) => (s === "off" ? validSubtitles[0].lang : "off"))}
                  aria-label="Subtitles"
                >
                  <Subtitles size={12} /> {activeSub === "off" ? "CC Off" : "CC On"}
                </button>
              )}

              <button type="button" className="vx-ctrl-btn" onClick={toggleMute} aria-label="Mute">
                {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  if (videoRef.current) {
                    videoRef.current.volume = val;
                    videoRef.current.muted = val === 0;
                  }
                  setMuted(val === 0);
                }}
                className="vx-vol-slider"
                style={{ width: 42 }}
                aria-label="Volume"
              />

              <button
                type="button"
                className="vx-ctrl-btn"
                aria-label="Picture in Picture"
                onClick={() => {
                  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
                  else videoRef.current?.requestPictureInPicture?.().catch(() => {});
                }}
              >
                <PictureInPicture2 size={12} />
              </button>

              <button type="button" className="vx-ctrl-btn" onClick={toggleFullscreen} aria-label="Fullscreen">
                {isFs ? <Minimize size={13} /> : <Maximize size={13} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
