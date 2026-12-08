import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useOtt } from "../context/OttContext";

export function HelpCenterPage() {
  return (
    <div className="container" style={{ maxWidth: 760, paddingTop: 18 }}>
      <h1 style={{ fontFamily: "Outfit, sans-serif" }}>Help Center</h1>
      <div className="form-stack">
        <div className="card card-pad"><strong>No Login Required</strong><p className="muted" style={{ margin: "6px 0 0" }}>Your My List, Continue Watching, and preferences are saved automatically on your device.</p></div>
        <div className="card card-pad"><strong>Adaptive Video Quality</strong><p className="muted" style={{ margin: "6px 0 0" }}>Use the quality selector inside the player to switch between Auto, 360p, 480p, 720p, 1080p, or 4K.</p></div>
      </div>
    </div>
  );
}

export function StaticDocPage({ title, field }) {
  const { settings } = useOtt();
  return (
    <div className="container" style={{ maxWidth: 760, paddingTop: 18 }}>
      <div className="card card-pad">
        <h1 style={{ marginTop: 0, fontFamily: "Outfit, sans-serif" }}>{title}</h1>
        <p className="muted" style={{ lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{settings?.[field] || "Information managed by VEXION."}</p>
      </div>
    </div>
  );
}

export function ContactUsPage() {
  const { settings, showToast } = useOtt();
  const [msg, setMsg] = useState("");
  return (
    <div className="container" style={{ maxWidth: 640, paddingTop: 18 }}>
      <div className="card card-pad form-stack">
        <h1 style={{ margin: 0, fontFamily: "Outfit, sans-serif" }}>Contact Us</h1>
        <div className="muted">Support Email: {settings?.supportEmail || "support@qikly.shop"}</div>
        <textarea className="textarea" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Write your message…" />
        <button type="button" className="btn btn-primary" onClick={() => { setMsg(""); showToast("Message noted! Contact support email for urgent help."); }}>Send</button>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="container" style={{ maxWidth: 480, paddingTop: 32, textAlign: "center" }}>
      <div className="card card-pad" style={{ padding: 36 }}>
        <div style={{ fontSize: 48, fontWeight: 900, color: "var(--primary)" }}>404</div>
        <h2 style={{ margin: "6px 0" }}>Page Not Found</h2>
        <Link to="/" className="btn btn-primary" style={{ marginTop: 10 }}>Go Home</Link>
      </div>
    </div>
  );
}
