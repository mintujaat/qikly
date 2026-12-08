import React from "react";
import { useOtt } from "../context/OttContext";

export default function SettingsPage() {
  const { prefs, setPrefs, showToast } = useOtt();

  return (
    <div className="container" style={{ paddingTop: 16, maxWidth: 680 }}>
      <h1 style={{ margin: "0 0 14px", fontSize: 24, fontFamily: "Outfit, sans-serif" }}>Playback & App Settings</h1>
      <div className="card card-pad form-stack">
        <div className="field">
          <label>Interface Language</label>
          <select className="select" value={prefs.language} onChange={(e) => setPrefs((p) => ({ ...p, language: e.target.value }))}>
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>
        <div className="field">
          <label>Preferred Quality</label>
          <select className="select" value={prefs.quality} onChange={(e) => setPrefs((p) => ({ ...p, quality: e.target.value }))}>
            <option value="auto">Auto (Adaptive)</option>
            <option value="1080p">1080p Full HD</option>
            <option value="720p">720p HD</option>
            <option value="480p">480p Data Saver</option>
          </select>
        </div>
        <div className="field">
          <label>Kids Mode Parental PIN (Device-Side)</label>
          <input
            type="password"
            className="input"
            maxLength={6}
            value={prefs.parentalPin}
            onChange={(e) => setPrefs((p) => ({ ...p, parentalPin: e.target.value }))}
            placeholder="Optional 4-digit PIN to exit Kids Mode"
          />
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
            Stored locally on this browser; a local PIN is for convenience and is not a server-side parental lock.
          </div>
        </div>
        <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Auto-Play Next Episode</span>
          <input type="checkbox" checked={prefs.autoPlayNext} onChange={(e) => setPrefs((p) => ({ ...p, autoPlayNext: e.target.checked }))} />
        </label>
        <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Auto-Play Trailer Previews</span>
          <input type="checkbox" checked={prefs.autoplayPreviews} onChange={(e) => setPrefs((p) => ({ ...p, autoplayPreviews: e.target.checked }))} />
        </label>
        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={() => {
            ["vx_ott_mylist_v1", "vx_ott_cw_v1", "vx_ott_history_v1", "vx_ott_prefs_v1", "vx_ott_searches_v1", "vx_ott_downloads_v1"].forEach((k) => localStorage.removeItem(k));
            showToast("Local device data cleared.");
            window.location.reload();
          }}
        >
          Clear Local Watch History & Preferences
        </button>
      </div>
    </div>
  );
}
