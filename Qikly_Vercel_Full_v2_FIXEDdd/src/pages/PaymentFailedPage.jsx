import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { XCircle } from "lucide-react";

export default function PaymentFailedPage() {
  const [params] = useSearchParams();
  const reason = params.get("reason") || "The payment could not be completed or was cancelled.";

  return (
    <div className="container page-wrap" style={{ maxWidth: 520 }}>
      <div className="card card-pad" style={{ textAlign: "center", padding: 34, marginTop: 18 }}>
        <XCircle size={56} style={{ margin: "0 auto 12px", color: "var(--danger)" }} />
        <h1 className="page-title">Payment Failed</h1>
        <p className="muted" style={{ margin: "6px 0 18px" }}>{reason}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <Link to="/checkout" className="btn btn-primary">Try Again</Link>
          <Link to="/cart" className="btn btn-ghost">Back to Cart</Link>
        </div>
      </div>
    </div>
  );
}
