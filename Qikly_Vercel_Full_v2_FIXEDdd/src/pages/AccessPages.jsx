import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, Copy, KeyRound, Sparkles } from "lucide-react";
import { useOtt } from "../context/OttContext";
import { apiFetch, formatMoney, VIEWER_SESSION_KEY, VIEWER_TOKEN_KEY } from "../lib/api";

export function AccessCodeGatePage() {
  const navigate = useNavigate();
  const { refreshOtt, setViewerSessionState, showToast } = useOtt();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function redeem(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch("/api/code/redeem", { method: "POST", body: JSON.stringify({ code }) });
      const sess = { code: res.code, expiresAt: res.expiresAt };
      try {
        if (res.token) localStorage.setItem(VIEWER_TOKEN_KEY, res.token);
        localStorage.setItem(VIEWER_SESSION_KEY, JSON.stringify(sess));
      } catch {}
      setViewerSessionState(sess);
      await refreshOtt();
      showToast("Code verified! Streaming unlocked.");
      navigate("/");
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 420, paddingTop: 28 }}>
      <div className="card card-pad">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <KeyRound size={20} style={{ color: "var(--primary)" }} />
          <h1 style={{ margin: 0, fontSize: 21, fontFamily: "Outfit, sans-serif" }}>Enter Access Code</h1>
        </div>
        <p className="muted" style={{ fontSize: 13, margin: "0 0 16px" }}>
          Paste your secret pass code below to unlock playback.
        </p>
        <form onSubmit={redeem} className="form-stack">
          <input
            className="input"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="E.g. VX7K9P2M"
            style={{ letterSpacing: "0.14em", fontWeight: 700, textTransform: "uppercase" }}
            required
          />
          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? "Verifying…" : "Unlock Streaming"}
          </button>
        </form>
        <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border)", textAlign: "center" }}>
          <Link to="/get-code" className="btn btn-ghost btn-full">
            <Sparkles size={15} style={{ color: "var(--primary)" }} /> Buy & Generate Instant Code
          </Link>
        </div>
      </div>
    </div>
  );
}

export function GetCodePage() {
  const { plans, razorpayKeyId, showToast } = useOtt();
  const [selectedPlan, setSelectedPlan] = useState(plans[0] || null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [generatedCode, setGeneratedCode] = useState("");
  const [validDays, setValidDays] = useState(1);

  const activePlan = selectedPlan || plans[0];

  async function handleBuy(e) {
    e.preventDefault();
    if (!activePlan) return;
    if (!window.Razorpay) return showToast("Razorpay is loading. Please try again.");
    setBusy(true);
    try {
      const order = await apiFetch("/api/code/create-order", {
        method: "POST",
        body: JSON.stringify({ planId: activePlan.id, buyerName, buyerEmail, buyerPhone }),
      });

      const rzp = new window.Razorpay({
        key: razorpayKeyId,
        amount: order.amount,
        currency: "INR",
        name: "VEXION",
        description: activePlan.title,
        order_id: order.razorpayOrderId,
        prefill: { name: buyerName, email: buyerEmail, contact: buyerPhone },
        theme: { color: "#e50914" },
        handler: async (resp) => {
          try {
            const v = await apiFetch("/api/code/verify-payment", {
              method: "POST",
              body: JSON.stringify({ orderId: order.orderId, ...resp }),
            });
            setGeneratedCode(v.code);
            setValidDays(v.validDays);
            showToast("Code generated! Copy & enter it to watch.");
          } catch (err) {
            showToast(err.message);
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (err) {
      showToast(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 820, paddingTop: 22 }}>
      {generatedCode ? (
        <div className="card card-pad" style={{ maxWidth: 440, margin: "16px auto", textAlign: "center", padding: 28 }}>
          <CheckCircle2 size={48} style={{ margin: "0 auto 10px", color: "var(--success)" }} />
          <h1 style={{ margin: "0 0 6px", fontSize: 22 }}>Your Code is Generated!</h1>
          <p className="muted" style={{ fontSize: 13, margin: "0 0 16px" }}>
            Valid for <strong>{validDays} day(s)</strong>. Copy this code and click <strong>Enter Code</strong> below:
          </p>
          <div style={{ background: "var(--bg-elev)", border: "1px dashed var(--primary)", borderRadius: 12, padding: 14, fontSize: 24, fontWeight: 900, letterSpacing: "0.18em", marginBottom: 14 }}>
            {generatedCode}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => { navigator.clipboard?.writeText(generatedCode); showToast("Code copied!"); }}
            >
              <Copy size={15} /> Copy Code
            </button>
            <Link to="/access" className="btn btn-primary">
              <KeyRound size={15} /> Enter Code
            </Link>
          </div>
        </div>
      ) : (
        <>
          <h1 style={{ margin: "0 0 6px", fontSize: 25, fontFamily: "Outfit, sans-serif", textAlign: "center" }}>
            Get Instant Access Code
          </h1>
          <p className="muted" style={{ textAlign: "center", margin: "0 0 18px", fontSize: 13.5 }}>
            Select a pass, pay via Razorpay, copy your code, and enter it to unlock streaming.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 18 }}>
            {plans.map((p) => {
              const sel = activePlan?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p)}
                  className="card card-pad"
                  style={{ textAlign: "left", border: sel ? "2px solid var(--primary)" : "1px solid var(--border)" }}
                >
                  <strong>{p.title}</strong>
                  <div style={{ fontSize: 26, fontWeight: 900, margin: "6px 0" }}>{formatMoney(p.price)}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{p.description}</div>
                </button>
              );
            })}
          </div>
          <form onSubmit={handleBuy} className="card card-pad form-stack" style={{ maxWidth: 440, margin: "0 auto" }}>
            <input className="input" placeholder="Your Name" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} required />
            <input type="email" className="input" placeholder="Email" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} required />
            <input className="input" placeholder="Phone (10 digits)" maxLength={10} value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} required />
            <button type="submit" className="btn btn-primary btn-full" disabled={busy || !activePlan}>
              {busy ? "Processing…" : `Pay ${formatMoney(activePlan?.price || 0)} & Get Code`}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
