import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";

export default function AboutUsPage() {
  const { settings } = useStore();
  return (
    <div className="container page-wrap" style={{ maxWidth: 800 }}>
      <div className="card card-pad">
        <h1 className="page-title">About {settings?.siteName || "Qikly Shop"}</h1>
        <p style={{ color: "var(--muted)", lineHeight: 1.7, fontSize: 15 }}>
          {settings?.about ||
            "Qikly Shop is a modern Indian e-commerce destination built to deliver curated quality products with transparent pricing, verified customer reviews, and fast delivery."}
        </p>
        <div style={{ marginTop: 18 }}>
          <Link to="/products" className="btn btn-primary">Explore Our Store</Link>
        </div>
      </div>
    </div>
  );
}
