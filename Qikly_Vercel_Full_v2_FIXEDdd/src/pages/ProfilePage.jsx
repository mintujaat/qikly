import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, Camera, Heart, LogOut, MapPin, Package, Star } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, fileToDataUrl, formatDate, getInitials } from "../lib/api";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { me, refreshMe, logout, showToast } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (me) {
      setName(me.name || "");
      setPhone(me.phone || "");
      apiFetch("/api/notifications").then((d) => setNotifications(d.notifications || [])).catch(() => {});
    }
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h2>Login to view your profile</h2>
          <Link to="/login?next=/profile" className="btn btn-primary">Login</Link>
        </div>
      </div>
    );
  }

  async function handleAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      await apiFetch("/api/user/profile-image", { method: "POST", body: JSON.stringify({ image: dataUrl }) });
      await refreshMe();
      showToast("Profile photo updated!");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/user/profile", { method: "POST", body: JSON.stringify({ name, phone }) });
      await refreshMe();
      showToast("Profile updated.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container page-wrap">
      <div className="card card-pad" style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
        <label style={{ position: "relative", cursor: "pointer" }}>
          <div style={{ width: 66, height: 66, borderRadius: 18, overflow: "hidden", background: "var(--primary)", display: "grid", placeItems: "center", color: "#fff", fontSize: 22, fontWeight: 800 }}>
            {me.profileImage ? <img src={me.profileImage} alt={me.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : getInitials(me.name)}
          </div>
          <span style={{ position: "absolute", right: -4, bottom: -4, width: 24, height: 24, borderRadius: 999, background: "var(--bg-elev)", border: "1px solid var(--border-subtle)", display: "grid", placeItems: "center" }}>
            <Camera size={12} />
          </span>
          <input type="file" accept="image/*" hidden onChange={handleAvatar} />
        </label>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{me.name}</h2>
          <div className="muted" style={{ fontSize: 13 }}>{me.email}</div>
        </div>
      </div>

      <div className="kpi-grid">
        <Link to="/orders" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Package size={18} style={{ color: "var(--accent)" }} /> <strong>My Orders</strong>
        </Link>
        <Link to="/addresses" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <MapPin size={18} style={{ color: "var(--success)" }} /> <strong>Addresses</strong>
        </Link>
        <Link to="/wishlist" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Heart size={18} style={{ color: "var(--danger)" }} /> <strong>Wishlist</strong>
        </Link>
        <Link to="/my-reviews" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Star size={18} style={{ color: "var(--warning)" }} /> <strong>My Reviews</strong>
        </Link>
      </div>

      <div className="pdp-grid">
        <form onSubmit={saveProfile} className="card card-pad form-stack">
          <h3 style={{ margin: 0 }}>Account Details</h3>
          <div className="field">
            <label>Full Name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label>Mobile Number</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save Changes"}
          </button>
          <button type="button" className="btn btn-danger" onClick={async () => { await logout(); navigate("/"); }}>
            <LogOut size={16} /> Logout
          </button>
        </form>

        <div className="card card-pad form-stack">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
              <Bell size={17} style={{ color: "var(--accent)" }} /> Notifications
            </h3>
            {notifications.some((n) => !n.is_read) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await apiFetch("/api/notifications/read-all", { method: "POST", body: "{}" });
                  setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                }}
              >
                Mark all read
              </button>
            )}
          </div>
          {!notifications.length ? (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>No notifications yet.</p>
          ) : (
            notifications.slice(0, 6).map((n) => (
              <div key={n.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                <strong style={{ fontSize: 13.5 }}>{n.title}</strong>
                <div className="muted" style={{ fontSize: 12.5 }}>{n.message}</div>
                <div className="muted" style={{ fontSize: 11 }}>{formatDate(n.created_at)}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
