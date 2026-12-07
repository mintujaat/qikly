import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshMe, showToast } = useStore();

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const accessToken = hashParams.get("access_token") || queryParams.get("access_token");
    if (!accessToken) {
      navigate("/login", { replace: true });
      return;
    }
    apiFetch("/api/auth/google", { method: "POST", body: JSON.stringify({ accessToken }) })
      .then(async () => {
        await refreshMe();
        showToast("Signed in with Google!");
        navigate("/", { replace: true });
      })
      .catch((err) => {
        showToast(err.message);
        navigate("/login", { replace: true });
      });
  }, [navigate, refreshMe, showToast]);

  return (
    <div className="container page-wrap" style={{ maxWidth: 420 }}>
      <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
        <h3>Completing Google Sign-In…</h3>
      </div>
    </div>
  );
}
