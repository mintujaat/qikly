import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Search, Truck } from "lucide-react";
import { apiFetch, formatDate } from "../lib/api";

const STEPS = [
  "Order Placed",
  "Payment Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

export default function OrderTrackingPage() {
  const { id } = useParams();
  const [query, setQuery] = useState(id || "");
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  async function lookup(num) {
    if (!num.trim()) return;
    setError("");
    try {
      const d = await apiFetch(`/api/orders/${encodeURIComponent(num.trim())}`);
      setOrder(d.order);
    } catch (err) {
      setOrder(null);
      setError(err.message);
    }
  }

  useEffect(() => {
    if (id) lookup(id);
  }, [id]);

  const currentIdx = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <div className="container page-wrap" style={{ maxWidth: 680 }}>
      <h1 className="page-title">Track Your Order</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(query);
        }}
        className="search-box"
        style={{ marginBottom: 16 }}
      >
        <Search size={17} className="muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter Order Number (e.g. QK12345678)"
        />
        <button type="submit" className="btn btn-primary btn-sm">Track</button>
      </form>

      {error && <div className="card card-pad" style={{ color: "var(--danger)" }}>{error}</div>}

      {order && (
        <div className="card card-pad form-stack">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <strong style={{ fontSize: 16 }}>Order #{order.orderNumber}</strong>
              <div className="muted" style={{ fontSize: 12.5 }}>Placed on {formatDate(order.createdAt)}</div>
            </div>
            <span className="status-pill status-confirmed">{order.orderStatus}</span>
          </div>

          {order.trackingNumber && (
            <div className="card card-pad" style={{ background: "var(--surface-2)", display: "flex", alignItems: "center", gap: 10 }}>
              <Truck size={18} style={{ color: "var(--accent)" }} />
              <div style={{ fontSize: 13 }}>
                Courier: <strong>{order.courierName || "Express"}</strong> • Tracking ID: <code>{order.trackingNumber}</code>
              </div>
            </div>
          )}

          <div className="form-stack" style={{ gap: 10 }}>
            {STEPS.map((step, i) => {
              const done = currentIdx >= i;
              return (
                <div key={step} style={{ display: "flex", alignItems: "center", gap: 10, opacity: done ? 1 : 0.45 }}>
                  <CheckCircle2 size={18} style={{ color: done ? "var(--success)" : "var(--muted)" }} />
                  <strong style={{ fontSize: 14 }}>{step}</strong>
                </div>
              );
            })}
          </div>

          {order.timeline?.length > 0 && (
            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              <strong style={{ fontSize: 13.5, display: "block", marginBottom: 8 }}>Activity Log</strong>
              {order.timeline.map((t, idx) => (
                <div key={idx} style={{ fontSize: 12.5, marginBottom: 6 }}>
                  <strong>{t.status}</strong> — {t.note} <span className="muted">({formatDate(t.at)})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
