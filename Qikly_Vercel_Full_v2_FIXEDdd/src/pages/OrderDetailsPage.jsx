import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Printer, RotateCcw, ShoppingCart, Truck, XCircle } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, FALLBACK_IMG, formatDate, formatMoney } from "../lib/api";

export default function OrderDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, showToast } = useStore();
  const [order, setOrder] = useState(null);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retReason, setRetReason] = useState("");
  const [showReturnBox, setShowReturnBox] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const d = await apiFetch(`/api/orders/${encodeURIComponent(id)}`);
      setOrder(d.order);
      setReturns(d.returns || []);
    } catch {
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  if (loading) return <div className="container page-wrap"><div className="card card-pad muted">Loading order…</div></div>;
  if (!order) return <div className="container page-wrap"><div className="card card-pad">Order not found.</div></div>;

  const canCancel = !["Shipped", "Out for Delivery", "Delivered", "Cancelled", "Returned"].includes(order.orderStatus);
  const canReturn = order.orderStatus === "Delivered" && returns.length === 0;

  async function handleCancel() {
    const reason = window.prompt("Reason for cancellation:");
    if (reason === null) return;
    try {
      await apiFetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      showToast("Order cancelled.");
      load();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleReturn(e) {
    e.preventDefault();
    try {
      await apiFetch(`/api/orders/${encodeURIComponent(order.id)}/return`, {
        method: "POST",
        body: JSON.stringify({ reason: retReason }),
      });
      setShowReturnBox(false);
      showToast("Return request submitted!");
      load();
    } catch (err) {
      showToast(err.message);
    }
  }

  function handleReorder() {
    order.items.forEach((it) => addToCart(it.productId, { size: it.size, color: it.color, qty: it.qty }));
    navigate("/cart");
  }

  return (
    <div className="container page-wrap">
      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>Order #{order.orderNumber}</h1>
          <div className="muted" style={{ fontSize: 12.5 }}>{formatDate(order.createdAt)}</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> Invoice
          </button>
          <Link to={`/track-order/${encodeURIComponent(order.orderNumber)}`} className="btn btn-primary btn-sm">
            <Truck size={14} /> Track
          </Link>
        </div>
      </div>

      <div className="pdp-grid">
        <div className="form-stack">
          <div className="card card-pad">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <strong>Items ({order.items?.length || 0})</strong>
              <span className="status-pill status-confirmed">{order.orderStatus}</span>
            </div>
            {(order.items || []).map((it) => (
              <div key={it.id} style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                <img src={it.imageUrl || FALLBACK_IMG} alt="" style={{ width: 54, height: 54, borderRadius: 10, objectFit: "cover" }} />
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: 13.5 }}>{it.productTitle}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>{it.variantLabel} • Qty {it.qty}</div>
                </div>
                <strong>{formatMoney(it.lineTotal)}</strong>
              </div>
            ))}
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px" }}>Delivery Address</h3>
            <div style={{ fontSize: 13.5 }}>
              <strong>{order.address?.fullName || order.guestName}</strong>
              <div>{order.address?.line1} {order.address?.line2}</div>
              <div>{order.address?.city}, {order.address?.state} - {order.address?.pincode}</div>
              <div className="muted">Phone: {order.address?.phone || order.guestPhone}</div>
            </div>
          </div>
        </div>

        <div className="form-stack">
          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px" }}>Payment & Invoice Summary</h3>
            <div className="toggle-row"><span className="muted">Payment Method</span><strong>{order.paymentMethod?.toUpperCase()}</strong></div>
            <div className="toggle-row"><span className="muted">Payment Status</span><strong>{order.paymentStatus}</strong></div>
            <div className="toggle-row"><span className="muted">Subtotal</span><strong>{formatMoney(order.subtotal)}</strong></div>
            {order.discountAmount > 0 && (
              <div className="toggle-row"><span className="muted">Discount</span><strong style={{ color: "var(--success)" }}>−{formatMoney(order.discountAmount)}</strong></div>
            )}
            <div className="toggle-row"><span className="muted">Shipping</span><strong>{order.shippingFee === 0 ? "FREE" : formatMoney(order.shippingFee)}</strong></div>
            <div className="toggle-row"><span className="muted">GST</span><strong>{formatMoney(order.taxAmount)}</strong></div>
            <div className="toggle-row" style={{ fontSize: 17 }}><strong>Total</strong><strong style={{ color: "var(--accent)" }}>{formatMoney(order.totalAmount)}</strong></div>
          </div>

          <div className="no-print" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleReorder}>
              <ShoppingCart size={14} /> Reorder
            </button>
            {canCancel && (
              <button type="button" className="btn btn-danger btn-sm" onClick={handleCancel}>
                <XCircle size={14} /> Cancel Order
              </button>
            )}
            {canReturn && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowReturnBox(true)}>
                <RotateCcw size={14} /> Request Return
              </button>
            )}
          </div>

          {showReturnBox && (
            <form onSubmit={handleReturn} className="card card-pad form-stack no-print">
              <h4 style={{ margin: 0 }}>Request Return / Refund</h4>
              <textarea className="textarea" value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder="Describe reason for return…" required />
              <button type="submit" className="btn btn-primary btn-sm">Submit Return Request</button>
            </form>
          )}

          {returns.length > 0 && (
            <div className="card card-pad">
              <h4 style={{ margin: "0 0 6px" }}>Return Status</h4>
              {returns.map((r) => (
                <div key={r.id} style={{ fontSize: 13 }}>
                  Status: <strong className="status-pill status-pending">{r.status}</strong> • Refund: {r.refund_status}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
