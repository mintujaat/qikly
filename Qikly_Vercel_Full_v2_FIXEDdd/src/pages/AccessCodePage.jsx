import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound, Sparkles } from "lucide-react";
import { apiFetch } from "../lib/api";

export default function AccessCodePage({ showToast }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [code, setCode] = useState(params.get("code") || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch("/api/code/session")
      .then((s) => {
        if (s.authenticated) navigate("/watch", { replace: true });
      })
      .catch(() => {});
  }, [navigate]);

  async function handleRedeem(e) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return showToast("Please enter an access code.");
    setBusy(true);
    try {
      await apiFetch("/api/code/redeem", {
        method: "POST",
        body: JSON.stringify({ code: cleaned }),
      });
      showToast("Access unlocked!");
      navigate("/watch", { replace: true });
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gate-wrap">
      <header className="vx-header">
        <div className="container vx-header-inner">
          <div className="vx-logo">
            VEX<span>ION</span>
          </div>
          <Link to="/get-code" className="btn btn-primary btn-sm">
            <Sparkles size={14} /> Get Code
          </Link>
        </div>
      </header>

      <div className="gate-center">
        <div className="gate-card">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <KeyRound size={22} style={{ color: "var(--primary)" }} />
            <h1 style={{ margin: 0, fontSize: 22, fontFamily: "Outfit, sans-serif" }}>Enter Access Code</h1>
          </div>
          <p className="muted" style={{ fontSize: 13, margin: "0 0 18px" }}>
            Enter your single-use secret code to unlock private HD streaming.
          </p>

          <form onSubmit={handleRedeem} className="form-stack">
            <div className="field">
              <label>Secret Access Code</label>
              <input
                className="input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="E.g. VX7K9P2M"
                maxLength={16}
                style={{ letterSpacing: "0.14em", fontWeight: 700, textTransform: "uppercase" }}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {busy ? "Verifying…" : "Continue to Watch"}
            </button>
          </form>

          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: "1px solid var(--border)",
              textAlign: "center",
            }}
          >
            <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
              Don't have a code? Generate one instantly via UPI / Card:
            </div>
            <Link to="/get-code" className="btn btn-ghost btn-full">
              <Sparkles size={15} style={{ color: "var(--primary)" }} /> Buy & Generate Instant Code
            </Link>
          </div>
        </div>
      </div>

      <footer style={{ textAlign: "center", padding: "12px 16px 20px", fontSize: 11.5 }} className="muted">
        Secure private streaming • Single-use time-limited access codes
      </footer>
    </div>
  );
}
