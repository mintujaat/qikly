import React from "react";
import { Link } from "react-router-dom";
import { useOtt } from "../context/OttContext";

export default function Footer() {
  const { settings } = useOtt();
  return (
    <footer className="ott-footer">
      <div className="container">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div className="vx-logo" style={{ fontSize: 18, marginBottom: 6 }}>{settings?.siteName || "VEXION"}</div>
            <p style={{ margin: 0, maxWidth: 360 }}>{settings?.tagline}</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center" }}>
            <Link to="/help">Help Center</Link>
            <Link to="/about">About Us</Link>
            <Link to="/contact">Contact Us</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/licensing">Content Licensing</Link>
            <Link to="/downloads">Downloads</Link>
          </div>
        </div>
        <div style={{ marginTop: 16, fontSize: 11.5, opacity: 0.75 }}>
          © {new Date().getFullYear()} {settings?.siteName || "VEXION"}. All titles are original, licensed, or public-domain.
        </div>
      </div>
    </footer>
  );
}
