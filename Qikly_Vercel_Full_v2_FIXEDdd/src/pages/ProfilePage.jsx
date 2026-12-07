import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Camera, Gift, LogOut, Package, ReceiptText, Shield, Wallet } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, fileToDataUrl, formatMoney, getInitials } from "../lib/api";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { me, balance, refreshMe, logout, showToast } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [upiId, setUpiId] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (me) {
      setName(me.name || "");
      setPhone(me.phone || "");
      setAddress(me.address || "");
      setUpiId(me.upiId || "");
    }
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
          <h2 style={{ margin: "0 0 8px" }}>Login to manage your account</h2>
          <Link to="/auth?next=/profile" className="btn btn-primary">
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  async function handleAvatarChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      await apiFetch("/api/user/profile-image", {
        method: "POST",
        body: JSON.stringify({ image: dataUrl }),
      });
      await refreshMe();
      showToast("Profile photo uploaded to R2! ✨");
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/user/profile", {
        method: "POST",
        body: JSON.stringify({ name, phone, address, upiId }),
      });
      await refreshMe();
      showToast("Profile saved.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="container page-wrap">
      {/* Header Card */}
      <div className="card card-pad" style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
        <label style={{ position: "relative", cursor: "pointer", flexShrink: 0 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              overflow: "hidden",
              background: "linear-gradient(135deg, var(--primary), var(--primary-2))",
              display: "grid",
              placeItems: "center",
              fontSize: 22,
              fontWeight: 800,
              color: "#fff",
            }}
          >
            {me.profileImage ? (
              <img src={me.profileImage} alt={me.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              getInitials(me.name)
            )}
          </div>
          <span
            style={{
              position: "absolute",
              right: -4,
              bottom: -4,
              width: 26,
              height: 26,
              borderRadius: 999,
              background: "var(--bg-elev)",
              border: "1px solid var(--border)",
              display: "grid",
              placeItems: "center",
              color: "var(--accent)",
            }}
          >
            <Camera size={13} />
          </span>
          <input type="file" accept="image/*" hidden onChange={handleAvatarChange} disabled={uploading} />
        </label>

        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontFamily: "Outfit, sans-serif" }}>{me.name}</h2>
          <div className="muted" style={{ fontSize: 12.5, overflow: "hidden", textOverflow: "ellipsis" }}>
            {me.email}
          </div>
          <div style={{ marginTop: 6, fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>
            Wallet: {formatMoney(balance)}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="kpi-grid" style={{ marginBottom: 14 }}>
        <Link to="/orders" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Package size={18} style={{ color: "var(--accent)" }} />
          <strong style={{ fontSize: 13.5 }}>My Orders</strong>
        </Link>
        <Link to="/wallet" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Wallet size={18} style={{ color: "var(--success)" }} />
          <strong style={{ fontSize: 13.5 }}>Wallet</strong>
        </Link>
        <Link to="/transactions" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <ReceiptText size={18} style={{ color: "var(--primary-2)" }} />
          <strong style={{ fontSize: 13.5 }}>History</strong>
        </Link>
        <Link to="/refer" className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Gift size={18} style={{ color: "var(--accent)" }} />
          <strong style={{ fontSize: 13.5 }}>Refer & Earn</strong>
        </Link>
      </div>

      {/* Profile Form */}
      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <h3 style={{ margin: "0 0 12px" }}>Account & Delivery Details</h3>
        <form onSubmit={handleSave} className="form-stack">
          <div className="field">
            <label>Full Name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label>Phone Number</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
          </div>
          <div className="field">
            <label>Delivery Address</label>
            <textarea
              className="textarea"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House no, Street, City, Pincode"
            />
          </div>
          <div className="field">
            <label>UPI ID (for payouts/refunds)</label>
            <input
              className="input"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              disabled={!!me.upiId}
              placeholder="yourname@upi"
            />
            {me.upiId && (
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                Locked after first save for security. Contact admin to update.
              </div>
            )}
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
            {saving ? "Saving…" : "Save Profile"}
          </button>
        </form>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Link to="/admin" className="btn btn-ghost">
          <Shield size={16} /> Admin Panel
        </Link>
        <button type="button" className="btn btn-danger" onClick={handleLogout}>
          <LogOut size={16} /> Logout
        </button>
      </div>
    </div>
  );
}
