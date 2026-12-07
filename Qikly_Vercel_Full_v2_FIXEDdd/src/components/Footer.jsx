import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function Footer() {
  const { settings, showToast } = useStore();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function subscribe(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const r = await apiFetch("/api/newsletter", { method: "POST", body: JSON.stringify({ email }) });
      setEmail("");
      showToast(r.message || "Subscribed!");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span className="brand-mark" style={{ width: 28, height: 28, fontSize: 14 }}>
                {settings?.logoText || "Q"}
              </span>
              <strong style={{ color: "var(--text)", fontSize: 15 }}>{settings?.siteName || "Qikly Shop"}</strong>
            </div>
            <p style={{ margin: "0 0 12px", fontSize: 12.5 }}>{settings?.tagline}</p>
            <form onSubmit={subscribe} style={{ display: "flex", gap: 6 }}>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Newsletter email…"
                style={{ padding: "8px 10px", fontSize: 13 }}
                required
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                Join
              </button>
            </form>
          </div>

          <div>
            <strong style={{ color: "var(--text)", display: "block", marginBottom: 8 }}>Shop</strong>
            <div className="form-stack" style={{ gap: 6, fontSize: 13 }}>
              <Link to="/products">All Products</Link>
              <Link to="/categories">Categories</Link>
              <Link to="/wishlist">Wishlist</Link>
              <Link to="/cart">Shopping Cart</Link>
            </div>
          </div>

          <div>
            <strong style={{ color: "var(--text)", display: "block", marginBottom: 8 }}>Customer Care</strong>
            <div className="form-stack" style={{ gap: 6, fontSize: 13 }}>
              <Link to="/orders">My Orders</Link>
              <Link to="/track-order">Track Order</Link>
              <Link to="/addresses">Saved Addresses</Link>
              <Link to="/contact">Contact Us</Link>
              <Link to="/faq">FAQs</Link>
            </div>
          </div>

          <div>
            <strong style={{ color: "var(--text)", display: "block", marginBottom: 8 }}>Policies & Info</strong>
            <div className="form-stack" style={{ gap: 6, fontSize: 13 }}>
              <Link to="/about">About Us</Link>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms & Conditions</Link>
              <Link to="/refund-policy">Return & Refund Policy</Link>
              <Link to="/shipping-policy">Shipping Policy</Link>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 22,
            paddingTop: 14,
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 10,
            fontSize: 12,
          }}
        >
          <span>© {new Date().getFullYear()} {settings?.siteName || "Qikly Shop"}. All rights reserved.</span>
          <span>
            {settings?.supportEmail} • {settings?.supportPhone}
          </span>
        </div>
      </div>
    </footer>
  );
}
