import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, FALLBACK_IMG, formatDate, formatMoney } from "../lib/api";

export default function OrdersPage() {
  const { me } = useStore();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!me) {
      setLoading(false);
      return;
    }
    apiFetch("/api/user/dashboard")
      .then((d) => setOrders(d.investments || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
          <Package size={40} style={{ margin: "0 auto 10px", color: "var(--accent)" }} />
          <h2 style={{ margin: "0 0 6px" }}>Login to view your orders</h2>
          <p className="muted" style={{ margin: "0 0 16px", fontSize: 13.5 }}>
            Track your Diwali purchases and order history from one place.
          </p>
          <Link to="/auth?next=/orders" className="btn btn-primary">
            Login / Sign Up
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">My Orders</h1>
      <p className="muted" style={{ margin: "0 0 16px", fontSize: 13.5 }}>
        All your Diwali Store orders & purchase confirmations.
      </p>

      {loading ? (
        <div className="card card-pad muted">Loading orders…</div>
      ) : !orders.length ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
          <h3 style={{ margin: "0 0 6px" }}>No orders yet</h3>
          <p className="muted" style={{ margin: "0 0 16px", fontSize: 13.5 }}>
            Start shopping the Diwali Mega Sale to see your orders here.
          </p>
          <Link to="/" className="btn btn-primary">
            Explore Store
          </Link>
        </div>
      ) : (
        <div className="form-stack">
          {orders.map((order) => (
            <div
              key={order.id}
              className="card card-pad"
              style={{ display: "flex", gap: 12, alignItems: "center" }}
            >
              <img
                src={order.imageUrl || FALLBACK_IMG}
                alt={order.planTitle || "Order"}
                style={{ width: 64, height: 64, borderRadius: 12, objectFit: "cover", flexShrink: 0 }}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_IMG;
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "start" }}>
                  <strong
                    style={{
                      fontSize: 14.5,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {order.planTitle || "Diwali Order"}
                  </strong>
                  <span className={`status-pill status-${order.status || "active"}`}>
                    {order.status === "active" ? "Confirmed" : order.status || "Confirmed"}
                  </span>
                </div>
                <div style={{ fontWeight: 800, color: "var(--accent)", marginTop: 4 }}>
                  {formatMoney(order.amount)}
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                  Ordered: {formatDate(order.createdAt || order.startAt)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
