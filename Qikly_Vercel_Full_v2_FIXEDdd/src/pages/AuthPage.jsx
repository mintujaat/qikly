import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function AuthPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { refreshMe, showToast } = useStore();
  const [mode, setMode] = useState(params.get("ref") ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(params.get("ref") || "");
  const [busy, setBusy] = useState(false);

  const nextPath = params.get("next") || "/";

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        mode === "login"
          ? { email, password }
          : { name, email, password, referralCode };
      await apiFetch(endpoint, { method: "POST", body: JSON.stringify(body) });
      await refreshMe();
      showToast(mode === "login" ? "Welcome back! 🪔" : "Account created! Happy Diwali shopping 🪔");
      navigate(nextPath);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-wrap" style={{ maxWidth: 460 }}>
      <div className="card card-pad" style={{ marginTop: 12 }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div className="brand-mark" style={{ margin: "0 auto 10px", width: 46, height: 46, fontSize: 22 }}>
            Q
          </div>
          <h1 className="page-title" style={{ margin: 0 }}>
            {mode === "login" ? "Welcome Back" : "Create Your Account"}
          </h1>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            {mode === "login"
              ? "Login to access your Diwali cart, wallet & orders."
              : "Join Qikly Diwali Mega Sale in seconds."}
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === "login" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setMode("login")}
          >
            Login
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === "signup" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setMode("signup")}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={onSubmit} className="form-stack">
          {mode === "signup" && (
            <div className="field">
              <label>Full Name</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>
          )}

          <div className="field">
            <label>Email Address</label>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              minLength={6}
              required
            />
          </div>

          {mode === "signup" && (
            <div className="field">
              <label>Referral Code (Optional)</label>
              <input
                className="input"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="QIKLY..."
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Login to Store" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
