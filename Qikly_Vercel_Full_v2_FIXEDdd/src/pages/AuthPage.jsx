import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function AuthPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { publicConfig, refreshMe, showToast } = useStore();
  const [mode, setMode] = useState(params.get("ref") ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(params.get("ref") || "");
  const [busy, setBusy] = useState(false);
  const [gisReady, setGisReady] = useState(false);
  const googleBtnRef = useRef(null);

  const nextPath = params.get("next") || "/";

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
                  body: JSON.stringify({
                    credential: response.credential,
                    referralCode,
                  }),
                });
                await refreshMe();
                showToast("Signed in with Google!");
                navigate(nextPath);
              } catch (err) {
                showToast(err.message || "Google sign-in failed.");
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
            shape: "rectangular",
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
  }, [publicConfig?.googleClientId, referralCode, nextPath, navigate, refreshMe, showToast]);

  function handleSupabaseGoogleFallback() {
    if (!publicConfig?.supabaseUrl) {
      return showToast("Google Sign-In is not configured yet.");
    }
    const redirectTo =
      publicConfig.supabaseAuthCallbackUrl || `${window.location.origin}/auth/callback`;
    const url = `${publicConfig.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(
      redirectTo
    )}`;
    window.location.href = url;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        mode === "login" ? { email, password } : { name, email, password, referralCode };
      await apiFetch(endpoint, { method: "POST", body: JSON.stringify(body) });
      await refreshMe();
      showToast(mode === "login" ? "Welcome back!" : "Account created successfully!");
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
          <div className="brand-mark" style={{ margin: "0 auto 10px", width: 46, height: 46, fontSize: 22 }}>
            Q
          </div>
          <h1 className="page-title" style={{ margin: 0 }}>
            {mode === "login" ? "Welcome Back" : "Create Your Account"}
          </h1>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            {mode === "login"
              ? "Sign in to access your cart, wallet & orders."
              : "Join Qikly Shop for fast mobile checkout."}
          </p>
        </div>

        {/* Google Sign-In Button */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <div
            ref={googleBtnRef}
            style={{ width: "100%", display: gisReady ? "flex" : "none", justifyContent: "center" }}
          />
          {!gisReady && (
            <button
              type="button"
              className="btn btn-google btn-full"
              onClick={handleSupabaseGoogleFallback}
              disabled={busy}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#FFC107"
                  d="M43.6 20.5H42V20H24v8h11.3C33.6 32.6 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
                />
                <path
                  fill="#FF3D00"
                  d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
                />
                <path
                  fill="#4CAF50"
                  d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
                />
                <path
                  fill="#1976D2"
                  d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2C41 35.4 44 30.2 44 24c0-1.3-.1-2.4-.4-3.5z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          )}
        </div>

        <div className="divider-or">OR CONTINUE WITH EMAIL</div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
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
            {busy ? "Please wait…" : mode === "login" ? "Login" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
