import React, { useEffect, useRef, useState } from "react";
import {
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatDuration } from "../lib/api";

export default function VideoPlayer({ src, poster, title }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hideTimer = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setShowControls(true);
  }, [src]);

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
      v.play().catch(() => {});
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

  function cycleSpeed() {
    const speeds = [0.75, 1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
    bumpControls();
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    bumpControls();
  }

  function toggleFullscreen() {
    const el = containerRef.current;
    const v = videoRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (v?.webkitEnterFullscreen) {
      // iOS Safari fallback
      v.webkitEnterFullscreen();
    }
  }

  function togglePiP() {
    const v = videoRef.current;
    if (!v) return;
    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
    } else if (v.requestPictureInPicture) {
      v.requestPictureInPicture().catch(() => {});
    }
  }

  return (
    <div
      ref={containerRef}
      className="vx-player-box"
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      onClick={(e) => {
        if (e.target === videoRef.current) togglePlay();
      }}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        controlsList="nodownload"
        className="vx-player-video"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          setShowControls(true);
        }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
      />

      {buffering && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            pointerEvents: "none",
            background: "rgba(0,0,0,0.35)",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          Buffering…
        </div>
      )}

      <div
        className="vx-player-overlay"
        style={{
          opacity: showControls || !playing ? 1 : 0,
          pointerEvents: showControls || !playing ? "auto" : "none",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: 13, textShadow: "0 2px 6px rgba(0,0,0,0.8)" }}>{title}</strong>
          <span style={{ fontSize: 10.5, fontWeight: 800, color: "var(--primary)", letterSpacing: "0.06em" }}>
            VEXION HD
          </span>
        </div>

        <div>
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
            aria-label="Seek video"
          />

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 6,
              marginTop: 8,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button type="button" className="vx-ctrl-btn play" onClick={togglePlay} aria-label="Play/Pause">
                {playing ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button type="button" className="vx-ctrl-btn" onClick={() => skip(-10)} aria-label="Back 10s">
                <RotateCcw size={13} /> 10s
              </button>
              <button type="button" className="vx-ctrl-btn" onClick={() => skip(10)} aria-label="Forward 10s">
                10s <RotateCw size={13} />
              </button>
              <span style={{ fontSize: 11.5, color: "#e2e8f0", marginLeft: 4 }}>
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button type="button" className="vx-ctrl-btn" onClick={cycleSpeed}>
                {speed}x
              </button>
              <button type="button" className="vx-ctrl-btn" onClick={toggleMute} aria-label="Mute">
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <button type="button" className="vx-ctrl-btn" onClick={togglePiP} aria-label="Picture in Picture">
                <PictureInPicture2 size={14} />
              </button>
              <button type="button" className="vx-ctrl-btn" onClick={toggleFullscreen} aria-label="Fullscreen">
                {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
