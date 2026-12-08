import React from "react";
import { HardDrive, Trash2 } from "lucide-react";
import { useOtt } from "../context/OttContext";

export default function DownloadsPage() {
  const { downloads, setDownloads, showToast } = useOtt();

  return (
    <div className="container" style={{ paddingTop: 16, maxWidth: 760 }}>
      <h1 style={{ margin: "0 0 6px", fontSize: 24, fontFamily: "Outfit, sans-serif" }}>Offline Library</h1>
      <p className="muted" style={{ margin: "0 0 16px", fontSize: 13 }}>
        Only titles explicitly licensed for offline browser caching appear here. Protected HLS streams require an active connection.
      </p>

      {!downloads.length ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <HardDrive size={40} style={{ margin: "0 auto 10px", color: "var(--muted)" }} />
          <h3 style={{ margin: "0 0 6px" }}>No Offline Downloads</h3>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Save eligible licensed videos for offline playback when supported by your browser.
          </p>
        </div>
      ) : (
        <div className="form-stack">
          {downloads.map((d) => (
            <div key={d.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{d.title}</strong><div className="muted" style={{ fontSize: 12 }}>{d.quality} • {d.sizeMb} MB</div></div>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => { setDownloads((p) => p.filter((x) => x.id !== d.id)); showToast("Removed"); }}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
