import React from "react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="container page-wrap" style={{ maxWidth: 500 }}>
      <div className="card card-pad" style={{ textAlign: "center", padding: 42, marginTop: 20 }}>
        <div style={{ fontSize: 52, fontWeight: 800, color: "var(--accent)" }}>404</div>
        <h1 className="page-title">Page Not Found</h1>
        <p className="muted" style={{ margin: "6px 0 18px" }}>
          The page you are looking for doesn't exist or has been moved.
        </p>
        <Link to="/" className="btn btn-primary">Go to Homepage</Link>
      </div>
    </div>
  );
}
