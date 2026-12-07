import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";

const META = {
  privacy: { title: "Privacy Policy", field: "privacy" },
  terms: { title: "Terms & Conditions", field: "terms" },
  refund: { title: "Return & Refund Policy", field: "refund" },
  shipping: { title: "Shipping Policy", field: "shippingPolicy" },
};

export default function LegalPage({ type = "privacy" }) {
  const { settings } = useStore();
  const info = META[type] || META.privacy;
  const content = settings?.[info.field] || "Policy details are managed by the store administrator.";

  return (
    <div className="container page-wrap" style={{ maxWidth: 760 }}>
      <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 12 }}>
        ← Back to Store
      </Link>
      <div className="card card-pad">
        <h1 className="page-title">{info.title}</h1>
        <p style={{ whiteSpace: "pre-wrap", color: "var(--muted)", lineHeight: 1.7, fontSize: 14.5 }}>
          {content}
        </p>
      </div>
    </div>
  );
}
