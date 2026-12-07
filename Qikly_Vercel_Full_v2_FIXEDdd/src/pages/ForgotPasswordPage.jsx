import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useStore();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [previewCode, setPreviewCode] = useState("");

  async function requestReset(e) {
    e.preventDefault();
    try {
      const r = await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (r.resetCodePreview) setPreviewCode(r.resetCodePreview);
      showToast(r.message);
      setStep(2);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function confirmReset(e) {
    e.preventDefault();
    try {
      const r = await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, token, newPassword }),
      });
      showToast(r.message);
      navigate("/login");
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="container page-wrap" style={{ maxWidth: 440 }}>
      <div className="card card-pad" style={{ marginTop: 14 }}>
        <h1 className="page-title">Reset Password</h1>
        {step === 1 ? (
          <form onSubmit={requestReset} className="form-stack" style={{ marginTop: 12 }}>
            <div className="field">
              <label>Registered Email</label>
              <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary btn-full">Send Reset Code</button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="form-stack" style={{ marginTop: 12 }}>
            {previewCode && (
              <div className="card card-pad" style={{ background: "var(--pill-bg)", fontSize: 13 }}>
                Your Reset Code: <strong>{previewCode}</strong>
              </div>
            )}
            <div className="field">
              <label>Reset Code</label>
              <input className="input" value={token} onChange={(e) => setToken(e.target.value.toUpperCase())} required />
            </div>
            <div className="field">
              <label>New Password</label>
              <input type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} required />
            </div>
            <button type="submit" className="btn btn-primary btn-full">Update Password</button>
          </form>
        )}
        <div style={{ marginTop: 14, textAlign: "center", fontSize: 13 }}>
          <Link to="/login" style={{ color: "var(--accent)", fontWeight: 700 }}>Back to Login</Link>
        </div>
      </div>
    </div>
  );
}
