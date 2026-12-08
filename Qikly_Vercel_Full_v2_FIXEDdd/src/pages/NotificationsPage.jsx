import React from "react";
import { Bell } from "lucide-react";
import { useOtt } from "../context/OttContext";
import { formatDate } from "../lib/api";

export default function NotificationsPage() {
  const { announcements, showToast } = useOtt();

  async function enableBrowserPush() {
    if (!("Notification" in window)) return showToast("Browser notifications are not supported.");
    const perm = await Notification.requestPermission();
    showToast(perm === "granted" ? "Browser notifications enabled!" : "Permission not granted.");
  }

  return (
    <div className="container" style={{ paddingTop: 16, maxWidth: 740 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontFamily: "Outfit, sans-serif" }}>Notifications</h1>
        <button type="button" className="btn btn-ghost btn-sm" onClick={enableBrowserPush}>
          <Bell size={14} /> Enable Alerts
        </button>
      </div>

      {!announcements.length ? (
        <div className="card card-pad muted">No new announcements right now.</div>
      ) : (
        <div className="form-stack">
          {announcements.map((a) => (
            <div key={a.id} className="card card-pad">
              <strong>{a.title}</strong>
              <p className="muted" style={{ margin: "6px 0", fontSize: 13.5 }}>{a.message}</p>
              <div className="muted" style={{ fontSize: 11 }}>{formatDate(a.created_at)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
