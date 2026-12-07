import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Package, Truck } from "lucide-react";

export default function PaymentSuccessPage() {
  const [params] = useSearchParams();
  const orderNumber = params.get("order") || "";
  const orderId = params.get("id") || "";

  return (
    <div className="container page-wrap" style={{ maxWidth: 520 }}>
      <div className="card card-pad" style={{ textAlign: "center", padding: 34, marginTop: 18 }}>
        <CheckCircle2 size={56} style={{ margin: "0 auto 12px", color: "var(--success)" }} />
        <h1 className="page-title">Order Confirmed!</h1>
        <p className="muted" style={{ margin: "6px 0 16px" }}>
          Thank you for shopping with Qikly Shop. Your order{" "}
          {orderNumber && <strong>#{orderNumber}</strong>} has been placed successfully.
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          {orderId && (
            <Link to={`/orders/${encodeURIComponent(orderId)}`} className="btn btn-primary">
              <Package size={16} /> View Order Details
            </Link>
          )}
          <Link to={`/track-order/${encodeURIComponent(orderNumber)}`} className="btn btn-ghost">
            <Truck size={16} /> Track Order
          </Link>
          <Link to="/products" className="btn btn-ghost">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
