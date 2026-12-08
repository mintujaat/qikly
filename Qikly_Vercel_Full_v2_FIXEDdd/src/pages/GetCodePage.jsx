import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Copy, KeyRound, ShieldCheck } from "lucide-react";
import { apiFetch, formatMoney } from "../lib/api";

export default function GetCodePage({ showToast }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState({ razorpayKeyId: "", plans: [] });
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [generatedCode, setGeneratedCode] = useState("");
  const [validDays, setValidDays] = useState(1);

  useEffect(() => {
    apiFetch("/api/public/config")
      .then((d) => {
        setConfig(d);
        if (d.plans?.length) setSelectedPlan(d.plans[0]);
      })
      .catch((e) => showToast(e.message));
  }, [showToast]);

  async function handleBuyCode(e) {
    e.preventDefault();
    if (!selectedPlan) return showToast("Select a pass plan.");
    if (!window.Razorpay) return showToast("Razorpay is loading. Please try again.");
    setBusy(true);
    try {
      const order = await apiFetch("/api/code/create-order", {
        method: "POST",
        body: JSON.stringify({
          planId: selectedPlan.id,
          buyerName,
          buyerEmail,
          buyerPhone,
        }),
      });

      const rzp = new window.Razorpay({
        key: config.razorpayKeyId,
        amount: order.amount,
        currency: "INR",
        name: "VEXION",
        description: selectedPlan.title,
        order_id: order.razorpayOrderId,
        prefill: { name: buyerName, email: buyerEmail, contact: buyerPhone },
        theme: { color: "#e50914" },
        handler: async (resp) => {
          try {
            const verified = await apiFetch("/api/code/verify-payment", {
              method: "POST",
              body: JSON.stringify({ orderId: order.orderId, ...resp }),
            });
            setGeneratedCode(verified.code);
            setValidDays(verified.validDays);
            showToast("Payment verified! Your access code is ready.");
          } catch (err) {
            showToast(err.message);
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.open();
    } catch (err) {
      showToast(err.message);
      setBusy(false);
    }
  }

  async function activateAndWatch() {
    if (!generatedCode) return;
    try {
      await apiFetch("/api/code/redeem", {
        method: "POST",
        body: JSON.stringify({ code: generatedCode }),
      });
      navigate("/watch", { replace: true });
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="gate-wrap">
      <header className="vx-header">
        <div className="container vx-header-inner">
          <Link to="/" className="vx-logo">
            VEX<span>ION</span>
          </Link>
          <Link to="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Enter Code
          </Link>
        </div>
      </header>

      <div className="container" style={{ padding: "22px 14px 48px", maxWidth: 880 }}>
        {generatedCode ? (
          <div className="card card-pad" style={{ maxWidth: 440, margin: "20px auto", textAlign: "center", padding: 28 }}>
            <CheckCircle2 size={50} style={{ margin: "0 auto 12px", color: "var(--success)" }} />
            <h1 style={{ margin: "0 0 6px", fontSize: 22 }}>Your Access Code is Ready!</h1>
            <p className="muted" style={{ fontSize: 13, margin: "0 0 18px" }}>
              Valid for <strong>{validDays} day(s)</strong> once activated. Save or copy this code:
            </p>
            <div
              style={{
                background: "var(--bg-elev)",
                border: "1px dashed var(--primary)",
                borderRadius: 12,
                padding: "14px 16px",
                fontSize: 24,
                fontWeight: 900,
                letterSpacing: "0.18em",
                color: "#fff",
                marginBottom: 14,
              }}
            >
              {generatedCode}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  navigator.clipboard?.writeText(generatedCode);
                  showToast("Code copied!");
                }}
              >
                <Copy size={15} /> Copy Code
              </button>
              <button type="button" className="btn btn-primary" onClick={activateAndWatch}>
                Watch Now →
              </button>
            </div>
          </div>
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: 22 }}>
              <h1 style={{ margin: "0 0 6px", fontFamily: "Outfit, sans-serif", fontSize: 26 }}>
                Generate Instant Access Code
              </h1>
              <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                Choose a pass below, pay securely with UPI / Card, and get your secret code immediately.
              </p>
            </div>

            {/* Pass Plans */}
            <div className="plan-grid" style={{ marginBottom: 20 }}>
              {(config.plans || []).map((plan) => {
                const active = selectedPlan?.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan)}
                    className="card card-pad"
                    style={{
                      textAlign: "left",
                      border: active ? "2px solid var(--primary)" : "1px solid var(--border)",
                      background: active ? "rgba(229, 9, 20, 0.08)" : "var(--surface)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong style={{ fontSize: 16 }}>{plan.title}</strong>
                      {plan.badge && (
                        <span style={{ fontSize: 10, fontWeight: 800, background: "var(--primary)", color: "#fff", padding: "3px 7px", borderRadius: 6 }}>
                          {plan.badge}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 900, margin: "8px 0 4px", fontFamily: "Outfit, sans-serif" }}>
                      {formatMoney(plan.price)}
                    </div>
                    <div className="muted" style={{ fontSize: 12.5 }}>{plan.description}</div>
                  </button>
                );
              })}
            </div>

            {/* Buyer Details + Pay */}
            <form onSubmit={handleBuyCode} className="card card-pad form-stack" style={{ maxWidth: 460, margin: "0 auto" }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                <KeyRound size={18} style={{ color: "var(--primary)" }} /> Complete Payment
              </h3>
              <div className="field">
                <label>Your Name</label>
                <input className="input" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="Your name" required />
              </div>
              <div className="field">
                <label>Email (for receipt)</label>
                <input type="email" className="input" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <div className="field">
                <label>Phone Number</label>
                <input className="input" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="10-digit mobile" maxLength={10} required />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={busy || !selectedPlan}>
                {busy ? "Processing…" : `Pay ${formatMoney(selectedPlan?.price || 0)} & Generate Code`}
              </button>
              <div className="muted" style={{ fontSize: 11.5, display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
                <ShieldCheck size={14} style={{ color: "var(--success)" }} /> Instant automated delivery via Razorpay
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
