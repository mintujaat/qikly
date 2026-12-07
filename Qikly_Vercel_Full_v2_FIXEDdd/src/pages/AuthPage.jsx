import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function AuthPage({ defaultMode = "login" }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { publicConfig, refreshMe, showToast } = useStore();
  const [mode, setMode] = useState(params.get("ref") ? "signup" : defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(params.get("ref") || "");
  const [busy, setBusy] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  const googleBtnRef = useRef(null);

  const nextPath = params.get("next") || "/";

  useEffect(() => {
    setMode(params.get("ref") ? "signup" : defaultMode);
  }, [defaultMode, params]);

  useEffect(() => {
    if (!publicConfig?.googleClientId) return;
    let cancelled = false;
    let tries = 0;
    function initGis() {
      if (cancelled) return;
      if (window.google?.accounts?.id && googleBtnRef.current) {
        try {
          window.google.accounts.id.initialize({
            client_id: publicConfig.googleClientId,
            callback: async (response) => {
              if (!response?.credential) return;
              setBusy(true);
              try {
                await apiFetch("/api/auth/google", {
                  method: "POST",
                  body: JSON.stringify({ credential: response.credential }),
                });
                await refreshMe();
                showToast("Signed in with Google!");
                navigate(nextPath);
              } catch (err) {
                showToast(err.message);
              } finally {
                setBusy(false);
              }
            },
          });
          googleBtnRef.current.innerHTML = "";
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "continue_with",
            width: Math.min(360, googleBtnRef.current.offsetWidth || 320),
          });
          setGisReady(true);
        } catch {
          setGisReady(false);
        }
      } else if (tries < 20) {
        tries += 1;
        setTimeout(initGis, 250);
      }
    }
    initGis();
    return () => {
      cancelled = true;
    };
  }, [publicConfig?.googleClientId, nextPath, navigate, refreshMe, showToast]);

  function handleSupabaseGoogleFallback() {
    if (!publicConfig?.supabaseUrl) return showToast("Google Sign-In is not configured.");
    const redirectTo = publicConfig.supabaseAuthCallbackUrl || `${window.location.origin}/auth/callback`;
    window.location.href = `${publicConfig.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body = mode === "login" ? { email, password } : { name, email, phone, password, referralCode };
      await apiFetch(endpoint, { method: "POST", body: JSON.stringify(body) });
      await refreshMe();
      showToast(mode === "login" ? "Welcome back!" : "Account created!");
      navigate(nextPath);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page-wrap" style={{ maxWidth: 440 }}>
      <div className="card card-pad" style={{ marginTop: 12 }}>
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div className="brand-mark" style={{ margin: "0 auto 10px", width: 46, height: 46, fontSize: 22 }}>Q</div>
          <h1 className="page-title" style={{ margin: 0 }}>{mode === "login" ? "Login" : "Create Account"}</h1>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            {mode === "login" ? "Sign in to manage orders, addresses & wishlist." : "Join Qikly Shop in seconds."}
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <div ref={googleBtnRef} style={{ width: "100%", display: gisReady ? "flex" : "none", justifyContent: "center" }} />
          {!gisReady && (
            <button type="button" className="btn btn-google btn-full" onClick={handleSupabaseGoogleFallback} disabled={busy}>
              Continue with Google
            </button>
          )}
        </div>

        <div className="divider-or">OR</div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
          <Link to="/login" className={`btn btn-sm ${mode === "login" ? "btn-primary" : "btn-ghost"}`} onClick={() => setMode("login")}>
            Login
          </Link>
          <Link to="/register" className={`btn btn-sm ${mode === "signup" ? "btn-primary" : "btn-ghost"}`} onClick={() => setMode("signup")}>
            Register
          </Link>
        </div>

        <form onSubmit={onSubmit} className="form-stack">
          {mode === "signup" && (
            <>
              <div className="field">
                <label>Full Name</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="field">
                <label>Mobile Number</label>
                <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile" />
              </div>
            </>
          )}
          <div className="field">
            <label>Email Address</label>
            <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ margin: 0 }}>Password</label>
              {mode === "login" && (
                <Link to="/forgot-password" style={{ fontSize: 12, color: "var(--accent)", fontWeight: 600 }}>
                  Forgot password?
                </Link>
              )}
            </div>
            <input type="password" className="input" style={{ marginTop: 5 }} value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
          </div>
          {mode === "signup" && (
            <div className="field">
              <label>Referral Code (Optional)</label>
              <input className="input" value={referralCode} onChange={(e) => setReferralCode(e.target.value.toUpperCase())} />
            </div>
          )}
          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Login" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
