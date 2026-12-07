import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch, formatDate } from "../lib/api";

export default function MyReviewsPage() {
  const { me } = useStore();
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    if (!me) return;
    apiFetch("/api/my-reviews").then((d) => setReviews(d.reviews || [])).catch(() => {});
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h2>Login to view your reviews</h2>
          <Link to="/login?next=/my-reviews" className="btn btn-primary">Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">My Reviews ({reviews.length})</h1>
      {!reviews.length ? (
        <div className="card card-pad muted" style={{ marginTop: 12 }}>You haven't reviewed any delivered products yet.</div>
      ) : (
        <div className="form-stack" style={{ marginTop: 12 }}>
          {reviews.map((r) => (
            <div key={r.id} className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <strong>{r.title || "Product Review"}</strong>
                <span style={{ color: "var(--warning)" }}>{"★".repeat(r.rating)}</span>
              </div>
              <p className="muted" style={{ margin: "6px 0", fontSize: 13.5 }}>{r.comment}</p>
              <div className="muted" style={{ fontSize: 11.5 }}>{formatDate(r.created_at)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
