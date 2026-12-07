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
    apiFetch("/api/orders")
      .then((d) => setOrders(d.orders || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <Package size={42} style={{ margin: "0 auto 10px", color: "var(--accent)" }} />
          <h2>Login to view your orders</h2>
          <Link to="/login?next=/orders" className="btn btn-primary">Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">My Orders ({orders.length})</h1>
      {loading ? (
        <div className="card card-pad muted">Loading orders…</div>
      ) : !orders.length ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h3>No orders placed yet</h3>
          <Link to="/products" className="btn btn-primary">Start Shopping</Link>
        </div>
      ) : (
        <div className="form-stack" style={{ marginTop: 12 }}>
          {orders.map((o) => (
            <Link key={o.id} to={`/orders/${encodeURIComponent(o.id)}`} className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <strong>#{o.orderNumber}</strong>
                <span className={`status-pill status-${String(o.orderStatus).toLowerCase().replace(/\s+/g, "-")}`}>
                  {o.orderStatus}
                </span>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <img
                  src={o.items?.[0]?.imageUrl || FALLBACK_IMG}
                  alt=""
                  style={{ width: 54, height: 54, borderRadius: 10, objectFit: "cover" }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {o.items?.[0]?.productTitle || "Order"} {o.items?.length > 1 ? `+ ${o.items.length - 1} more` : ""}
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>{formatDate(o.createdAt)} • {o.paymentMethod.toUpperCase()}</div>
                </div>
                <strong style={{ color: "var(--accent)" }}>{formatMoney(o.totalAmount)}</strong>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
