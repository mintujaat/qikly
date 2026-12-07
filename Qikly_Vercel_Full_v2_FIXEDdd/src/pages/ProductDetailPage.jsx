import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Heart, MapPin, ShieldCheck, ShoppingCart, Star, Truck } from "lucide-react";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import { apiFetch, FALLBACK_IMG, formatDate, formatMoney, getDiscountPercent } from "../lib/api";

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { me, products, wishlist, toggleWishlist, addToCart, trackViewed, recentlyViewed, showToast } = useStore();

  const [detail, setDetail] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeImg, setActiveImg] = useState("");
  const [zoom, setZoom] = useState(false);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [qty, setQty] = useState(1);

  const [pincode, setPincode] = useState("");
  const [pinResult, setPinResult] = useState(null);

  // Review & Q&A forms
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [qText, setQText] = useState("");

  async function loadProduct() {
    setLoading(true);
    try {
      const d = await apiFetch(`/api/products/${encodeURIComponent(id)}`);
      setDetail(d.product);
      setReviews(d.reviews || []);
      setQuestions(d.questions || []);
      setRelated(d.related || []);
      setActiveImg(d.product.imageUrl || d.product.gallery?.[0] || FALLBACK_IMG);
      setSize(d.product.variants?.sizes?.[0] || "");
      setColor(d.product.variants?.colors?.[0] || "");
      trackViewed(d.product.id);
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProduct();
    window.scrollTo(0, 0);
  }, [id]);

  if (loading) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad muted">Loading product details…</div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h2>Product not found</h2>
          <Link to="/products" className="btn btn-primary">
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  const gallery = detail.gallery?.length ? detail.gallery : [detail.imageUrl];
  const discount = getDiscountPercent(detail.amount, detail.mrp);
  const isFav = wishlist.includes(detail.id);
  const outOfStock = detail.stock <= 0;
  const recentList = recentlyViewed
    .filter((rid) => rid !== detail.id)
    .map((rid) => products.find((p) => p.id === rid))
    .filter(Boolean)
    .slice(0, 4);

  async function checkPincode(e) {
    e.preventDefault();
    try {
      const r = await apiFetch(`/api/pincode/${encodeURIComponent(pincode)}`);
      setPinResult(r);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/reviews", {
        method: "POST",
        body: JSON.stringify({ productId: detail.id, rating: revRating, title: revTitle, comment: revComment }),
      });
      setRevTitle("");
      setRevComment("");
      showToast("Review submitted!");
      loadProduct();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function submitQuestion(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/questions", {
        method: "POST",
        body: JSON.stringify({ productId: detail.id, question: qText }),
      });
      setQText("");
      showToast("Question posted!");
      loadProduct();
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="container page-wrap" style={{ paddingBottom: 90 }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate(-1)} style={{ marginBottom: 12 }}>
        <ArrowLeft size={15} /> Back
      </button>

      <div className="pdp-grid">
        {/* Image Gallery + Zoom */}
        <div>
          <div
            className="card"
            style={{ overflow: "hidden", position: "relative", cursor: zoom ? "zoom-out" : "zoom-in" }}
            onClick={() => setZoom((z) => !z)}
          >
            <img
              src={activeImg || FALLBACK_IMG}
              alt={detail.title}
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                objectFit: "cover",
                transform: zoom ? "scale(1.45)" : "scale(1)",
                transition: "transform 0.25s ease",
              }}
            />
            <span className="discount-tag">
              {outOfStock ? "OUT OF STOCK" : discount > 0 ? `${discount}% OFF` : detail.badge}
            </span>
            <button
              type="button"
              className={`wish-fab ${isFav ? "active" : ""}`}
              style={{ width: 38, height: 38 }}
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(detail.id);
              }}
            >
              <Heart size={18} fill={isFav ? "currentColor" : "none"} />
            </button>
          </div>

          {gallery.length > 1 && (
            <div style={{ display: "flex", gap: 8, marginTop: 10, overflowX: "auto" }}>
              {gallery.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImg(img)}
                  style={{
                    padding: 0,
                    border: activeImg === img ? "2px solid var(--primary)" : "1px solid var(--border-subtle)",
                    borderRadius: 10,
                    overflow: "hidden",
                    width: 64,
                    height: 64,
                    flexShrink: 0,
                  }}
                >
                  <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info & Controls */}
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span className="product-cat" style={{ margin: 0 }}>{detail.brand} • {detail.category}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--warning)", display: "inline-flex", alignItems: "center", gap: 3 }}>
              <Star size={13} fill="currentColor" /> {detail.avgRating} ({detail.reviewCount})
            </span>
          </div>

          <h1 className="page-title">{detail.title}</h1>

          <div className="price-row" style={{ marginTop: 10 }}>
            <span className="price-now" style={{ fontSize: 28, color: "var(--accent)" }}>
              {formatMoney(detail.amount)}
            </span>
            {detail.mrp > detail.amount && (
              <span className="price-mrp" style={{ fontSize: 15 }}>{formatMoney(detail.mrp)}</span>
            )}
            {discount > 0 && <span className="status-pill status-completed">Save {discount}%</span>}
          </div>

          <div style={{ fontSize: 13, fontWeight: 700, color: outOfStock ? "var(--danger)" : "var(--success)", marginBottom: 12 }}>
            {outOfStock ? "Currently Out of Stock" : `In Stock (${detail.stock} units available)`}
          </div>

          <p style={{ color: "var(--muted)", fontSize: 14, margin: "0 0 14px" }}>{detail.description}</p>

          {/* Variant Selectors */}
          {detail.variants?.sizes?.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Size: {size}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {detail.variants.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`cat-chip ${size === s ? "active" : ""}`}
                    onClick={() => setSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {detail.variants?.colors?.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Color: {color}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {detail.variants.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`cat-chip ${color === c ? "active" : ""}`}
                    onClick={() => setColor(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <strong style={{ fontSize: 13 }}>Quantity:</strong>
            <div className="qty-control" style={{ marginTop: 0 }}>
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
              <strong style={{ minWidth: 22, textAlign: "center" }}>{qty}</strong>
              <button type="button" onClick={() => setQty((q) => Math.min(detail.stock || 1, q + 1))}>+</button>
            </div>
          </div>

          {/* Pincode Delivery Check */}
          <form onSubmit={checkPincode} className="card card-pad" style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <MapPin size={15} style={{ color: "var(--accent)" }} /> Check Delivery & COD Availability
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit pincode (e.g. 122001)"
                maxLength={6}
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-ghost btn-sm">Check</button>
            </div>
            {pinResult && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: pinResult.serviceable ? "var(--success)" : "var(--danger)" }}>
                {pinResult.estimatedDelivery} • {pinResult.codAvailable ? "Cash on Delivery Available" : "Prepaid Only"}
              </div>
            )}
          </form>

          {/* Highlights & Specs */}
          {detail.highlights?.length > 0 && (
            <div className="card card-pad" style={{ marginBottom: 14 }}>
              <strong style={{ display: "block", marginBottom: 8 }}>Key Highlights</strong>
              <ul style={{ margin: 0, paddingLeft: 18, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.7 }}>
                {detail.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {detail.specifications?.length > 0 && (
            <div className="card card-pad" style={{ marginBottom: 14 }}>
              <strong style={{ display: "block", marginBottom: 8 }}>Specifications</strong>
              {detail.specifications.map((sp, i) => (
                <div key={i} className="toggle-row" style={{ fontSize: 13 }}>
                  <span className="muted">{sp.key}</span>
                  <strong>{sp.value}</strong>
                </div>
              ))}
            </div>
          )}

          <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <Truck size={16} style={{ color: "var(--accent)" }} /> {detail.deliveryText}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <ShieldCheck size={16} style={{ color: "var(--success)" }} /> 7-Day Replacement • Secure Razorpay & COD
            </div>
          </div>

          <div className="sticky-buy-bar">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={outOfStock}
              onClick={() => addToCart(detail, { size, color, qty })}
            >
              <ShoppingCart size={16} /> Add to Cart
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={outOfStock}
              onClick={() => {
                if (addToCart(detail, { size, color, qty })) navigate("/checkout");
              }}
            >
              Buy Now • {formatMoney(detail.amount * qty)}
            </button>
          </div>
        </div>
      </div>

      {/* Reviews & Ratings */}
      <section style={{ marginTop: 28 }}>
        <h2 className="section-heading" style={{ marginBottom: 12 }}>
          Customer Reviews ({reviews.length})
        </h2>
        <div className="pdp-grid">
          <div className="form-stack">
            {!reviews.length ? (
              <div className="card card-pad muted">No reviews yet. Be the first verified buyer to review!</div>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="card card-pad">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{r.userName}</strong>
                    <span style={{ color: "var(--warning)", fontWeight: 700, fontSize: 13 }}>{"★".repeat(r.rating)}</span>
                  </div>
                  {r.verifiedPurchase && (
                    <div style={{ fontSize: 11.5, color: "var(--success)", display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                      <CheckCircle2 size={12} /> Verified Purchase
                    </div>
                  )}
                  {r.title && <div style={{ fontWeight: 700, marginTop: 6 }}>{r.title}</div>}
                  <p className="muted" style={{ fontSize: 13.5, margin: "4px 0 0" }}>{r.comment}</p>
                  <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>{formatDate(r.createdAt)}</div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={submitReview} className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Write a Verified Review</h3>
            {!me && <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>Login required (delivered buyers only).</p>}
            <div className="field">
              <label>Rating</label>
              <select className="select" value={revRating} onChange={(e) => setRevRating(Number(e.target.value))}>
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Good</option>
                <option value={3}>3 Stars — Average</option>
                <option value={2}>2 Stars — Below Average</option>
                <option value={1}>1 Star — Poor</option>
              </select>
            </div>
            <div className="field">
              <label>Review Title</label>
              <input className="input" value={revTitle} onChange={(e) => setRevTitle(e.target.value)} placeholder="Great quality!" />
            </div>
            <div className="field">
              <label>Your Review</label>
              <textarea className="textarea" value={revComment} onChange={(e) => setRevComment(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={!me}>Submit Review</button>
          </form>
        </div>
      </section>

      {/* Questions & Answers */}
      <section style={{ marginTop: 26 }}>
        <h2 className="section-heading" style={{ marginBottom: 12 }}>Questions & Answers</h2>
        <div className="pdp-grid">
          <div className="form-stack">
            {!questions.length ? (
              <div className="card card-pad muted">No questions asked yet.</div>
            ) : (
              questions.map((q) => (
                <div key={q.id} className="card card-pad">
                  <strong style={{ fontSize: 13.5 }}>Q: {q.question}</strong>
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    {q.answer ? `A: ${q.answer}` : "Awaiting answer from store team."}
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={submitQuestion} className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Ask a Question</h3>
            <input className="input" value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Ask about size, warranty, battery…" required />
            <button type="submit" className="btn btn-ghost btn-sm">Post Question</button>
          </form>
        </div>
      </section>

      {related.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h2 className="section-heading" style={{ marginBottom: 12 }}>Related Products</h2>
          <div className="product-grid">{related.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}

      {recentList.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h2 className="section-heading" style={{ marginBottom: 12 }}>Recently Viewed</h2>
          <div className="product-grid">{recentList.map((p) => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  );
}
