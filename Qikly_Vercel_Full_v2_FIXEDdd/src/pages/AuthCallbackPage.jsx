import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshMe, showToast } = useStore();

  useEffect(() => {
    async function finishAuth() {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const queryParams = new URLSearchParams(window.location.search);
      const accessToken = hashParams.get("access_token") || queryParams.get("access_token");
      if (!accessToken) {
        showToast("Google sign-in could not be completed.");
        navigate("/auth", { replace: true });
        return;
      }
      try {
        await apiFetch("/api/auth/google", {
          method: "POST",
          body: JSON.stringify({ accessToken }),
        });
        await refreshMe();
        showToast("Signed in with Google!");
        navigate("/", { replace: true });
      } catch (err) {
        showToast(err.message || "Google sign-in failed.");
        navigate("/auth", { replace: true });
      }
    }
    finishAuth();
  }, [navigate, refreshMe, showToast]);

  return (
    <div className="container page-wrap" style={{ maxWidth: 420 }}>
      <div className="card card-pad" style={{ textAlign: "center", padding: 32, marginTop: 24 }}>
        <h3 style={{ margin: "0 0 6px" }}>Completing Google Sign-In…</h3>
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>
          Please wait a moment while we sign you in.
        </p>
      </div>
    </div>
  );
}
