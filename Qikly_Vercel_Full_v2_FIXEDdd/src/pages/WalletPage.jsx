import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownCircle, PlusCircle, ReceiptText, Wallet } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, formatMoney } from "../lib/api";

const QUICK_AMOUNTS = [100, 500, 1000, 2000];

export default function WalletPage() {
  const { me, balance, setBalance, publicConfig, settings, showToast, refreshMe } = useStore();
  const [dash, setDash] = useState(null);
  const [topupAmt, setTopupAmt] = useState("500");
  const [withdrawAmt, setWithdrawAmt] = useState("");
  const [busyTopup, setBusyTopup] = useState(false);
  const [busyWithdraw, setBusyWithdraw] = useState(false);

  async function loadDash() {
    if (!me) return;
    try {
      const d = await apiFetch("/api/user/dashboard");
      setDash(d);
      setBalance(Number(d.wallet || 0));
    } catch {}
  }

  useEffect(() => {
    loadDash();
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
          <Wallet size={40} style={{ margin: "0 auto 10px", color: "var(--accent)" }} />
          <h2 style={{ margin: "0 0 6px" }}>Login to access your Wallet</h2>
          <p className="muted" style={{ margin: "0 0 16px", fontSize: 13.5 }}>
            Add money securely with Razorpay for 1-tap Diwali shopping checkout.
          </p>
          <Link to="/auth?next=/wallet" className="btn btn-primary">
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  async function handleTopup(e) {
    e.preventDefault();
    const amount = Math.round(Number(topupAmt || 0));
    if (amount < 1) return showToast("Enter a valid amount.");
    if (!window.Razorpay) return showToast("Razorpay checkout is loading. Please try again.");
    setBusyTopup(true);
    try {
      const order = await apiFetch("/api/wallet/create-order", {
        method: "POST",
        body: JSON.stringify({ amount }),
      });
      const rzp = new window.Razorpay({
        key: publicConfig.razorpayKeyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: settings?.siteName || "Qikly Diwali Store",
        description: "Wallet Top-up",
        order_id: order.orderId,
        prefill: { name: me.name || "", email: me.email || "", contact: me.phone || "" },
        theme: { color: "#f59e0b" },
        handler: async (resp) => {
          try {
            const v = await apiFetch("/api/wallet/verify-payment", {
              method: "POST",
              body: JSON.stringify(resp),
            });
            setBalance(Number(v.balance || 0));
            showToast(`✅ ${formatMoney(amount)} added to your wallet!`);
            await loadDash();
            await refreshMe();
          } catch (err) {
            showToast(err.message);
          }
        },
      });
      rzp.open();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusyTopup(false);
    }
  }

  async function handleWithdraw(e) {
    e.preventDefault();
    const amount = Math.round(Number(withdrawAmt || 0));
    if (!amount) return showToast("Enter withdrawal amount.");
    setBusyWithdraw(true);
    try {
      const res = await apiFetch("/api/withdrawals", {
        method: "POST",
        body: JSON.stringify({ amount }),
      });
      setWithdrawAmt("");
      setBalance(Number(res.balance || 0));
      showToast(res.message || "Withdrawal request submitted.");
      await loadDash();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusyWithdraw(false);
    }
  }

  const wb = dash?.walletBreakdown || { total: balance, deposit: 0, earnings: 0, bonus: 0, withdrawable: 0 };
  const minW = dash?.minWithdrawal || publicConfig.minWithdrawal || 450;

  return (
    <div className="container page-wrap">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h1 className="page-title" style={{ margin: 0 }}>
          My Wallet
        </h1>
        <Link to="/transactions" className="btn btn-ghost btn-sm">
          <ReceiptText size={14} /> History
        </Link>
      </div>

      {/* Balance Card */}
      <div className="diwali-hero" style={{ marginTop: 0, marginBottom: 14 }}>
        <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 600 }}>AVAILABLE SHOPPING BALANCE</div>
        <div style={{ fontFamily: "Outfit, sans-serif", fontSize: 34, fontWeight: 800, margin: "4px 0 12px" }}>
          {formatMoney(wb.total)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <div style={{ background: "rgba(0,0,0,0.22)", padding: "8px 10px", borderRadius: 10 }}>
            <div style={{ fontSize: 10.5, opacity: 0.78 }}>Deposits</div>
            <strong style={{ fontSize: 13.5 }}>{formatMoney(wb.deposit)}</strong>
          </div>
          <div style={{ background: "rgba(0,0,0,0.22)", padding: "8px 10px", borderRadius: 10 }}>
            <div style={{ fontSize: 10.5, opacity: 0.78 }}>Bonus</div>
            <strong style={{ fontSize: 13.5 }}>{formatMoney(wb.bonus)}</strong>
          </div>
          <div style={{ background: "rgba(0,0,0,0.22)", padding: "8px 10px", borderRadius: 10 }}>
            <div style={{ fontSize: 10.5, opacity: 0.78 }}>Withdrawable</div>
            <strong style={{ fontSize: 13.5 }}>{formatMoney(wb.withdrawable)}</strong>
          </div>
        </div>
      </div>

      {/* Add Money */}
      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <h3 style={{ margin: "0 0 10px", display: "flex", alignItems: "center", gap: 8 }}>
          <PlusCircle size={18} style={{ color: "var(--accent)" }} /> Add Money via Razorpay
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 12 }}>
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              className={`btn btn-sm ${Number(topupAmt) === amt ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setTopupAmt(String(amt))}
            >
              ₹{amt}
            </button>
          ))}
        </div>
        <form onSubmit={handleTopup} className="form-stack">
          <div className="field">
            <label>Amount (INR)</label>
            <input
              type="number"
              min="1"
              className="input"
              value={topupAmt}
              onChange={(e) => setTopupAmt(e.target.value)}
              placeholder="Enter amount"
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={busyTopup}>
            {busyTopup ? "Opening Razorpay…" : `Add ${formatMoney(topupAmt)} Securely`}
          </button>
        </form>
      </div>

      {/* Withdraw */}
      <div className="card card-pad">
        <h3 style={{ margin: "0 0 6px", display: "flex", alignItems: "center", gap: 8 }}>
          <ArrowDownCircle size={18} style={{ color: "var(--success)" }} /> Request UPI Payout
        </h3>
        <p className="muted" style={{ fontSize: 12.5, margin: "0 0 12px" }}>
          Minimum withdrawal: {formatMoney(minW)}. Saved UPI:{" "}
          <strong style={{ color: "var(--text)" }}>{me.upiId || "Not set"}</strong>{" "}
          {!me.upiId && (
            <Link to="/profile" style={{ color: "var(--accent)", textDecoration: "underline" }}>
              Add UPI
            </Link>
          )}
        </p>
        <form onSubmit={handleWithdraw} className="form-stack">
          <div className="field">
            <label>Withdrawal Amount (INR)</label>
            <input
              type="number"
              min={minW}
              className="input"
              value={withdrawAmt}
              onChange={(e) => setWithdrawAmt(e.target.value)}
              placeholder={`Min ₹${minW}`}
            />
          </div>
          <button type="submit" className="btn btn-ghost btn-full" disabled={busyWithdraw}>
            {busyWithdraw ? "Submitting…" : "Submit Withdrawal Request"}
          </button>
        </form>
      </div>
    </div>
  );
}
