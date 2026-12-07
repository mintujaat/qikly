import React, { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Heart, ShieldCheck, ShoppingCart, Truck } from "lucide-react";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import {
  cleanDescription,
  FALLBACK_IMG,
  formatMoney,
  getDiscountPercent,
  getProductCategory,
} from "../lib/api";

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, wishlist, toggleWishlist, addToCart, buySingleProduct } = useStore();

  const product = useMemo(
    () => products.find((p) => p.id === decodeURIComponent(id || "")),
    [products, id]
  );

  const related = useMemo(() => {
    if (!product) return [];
    return products.filter((p) => p.id !== product.id).slice(0, 4);
  }, [products, product]);

  if (!product) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h2 style={{ margin: "0 0 8px" }}>Product not found</h2>
          <p className="muted" style={{ margin: "0 0 16px" }}>
            This item may have been sold out or removed.
          </p>
          <Link to="/" className="btn btn-primary">
            Back to Diwali Store
          </Link>
        </div>
      </div>
    );
  }

  const isFav = wishlist.includes(product.id);
  const discount = getDiscountPercent(product.amount, product.mrp);
  const category = getProductCategory(product);

  return (
    <div className="container page-wrap" style={{ paddingBottom: 90 }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => navigate(-1)}
        style={{ marginBottom: 12 }}
      >
        <ArrowLeft size={15} /> Back
      </button>

      <div className="pdp-grid">
        <div className="card" style={{ overflow: "hidden", position: "relative" }}>
          <img
            src={product.imageUrl || FALLBACK_IMG}
            alt={product.title}
            style={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover" }}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_IMG;
            }}
          />
          <span className="discount-tag" style={{ fontSize: 11.5, padding: "4px 9px" }}>
            {discount > 0 ? `${discount}% OFF` : product.badge || "DIWALI DEAL"}
          </span>
          <button
            type="button"
            className={`wish-fab ${isFav ? "active" : ""}`}
            style={{ width: 38, height: 38 }}
            onClick={() => toggleWishlist(product.id)}
            aria-label="Toggle wishlist"
          >
            <Heart size={18} fill={isFav ? "currentColor" : "none"} />
          </button>
        </div>

        <div style={{ marginTop: 14 }}>
          <span className="product-cat" style={{ fontSize: 12 }}>
            {category} • DIWALI SALE
          </span>
          <h1 className="page-title" style={{ marginTop: 4 }}>
            {product.title}
          </h1>

          <div className="price-row" style={{ marginTop: 10, marginBottom: 14 }}>
            <span className="price-now" style={{ fontSize: 26, color: "var(--accent)" }}>
              {formatMoney(product.amount)}
            </span>
            {product.mrp > product.amount && (
              <span className="price-mrp" style={{ fontSize: 15 }}>
                {formatMoney(product.mrp)}
              </span>
            )}
            {discount > 0 && (
              <span className="status-pill status-completed">Save {discount}%</span>
            )}
          </div>

          <p style={{ margin: "0 0 16px", color: "var(--muted)", fontSize: 14.5 }}>
            {cleanDescription(product.description) ||
              "Festive Diwali special product with fast delivery and secure wallet checkout."}
          </p>

          <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5 }}>
              <Truck size={18} style={{ color: "var(--accent)" }} />
              <span>{product.deliveryText || "Free Diwali Express Delivery"}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5 }}>
              <ShieldCheck size={18} style={{ color: "var(--success)" }} />
              <span>100% Secure Razorpay & Qikly Wallet Checkout</span>
            </div>
          </div>

          <div className="sticky-buy-bar">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => addToCart(product.id)}
            >
              <ShoppingCart size={16} /> Add to Bag
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => buySingleProduct(product, navigate)}
            >
              Buy Now • {formatMoney(product.amount)}
            </button>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section style={{ marginTop: 28 }}>
          <h2 className="section-heading" style={{ marginBottom: 12 }}>
            More Diwali Deals
          </h2>
          <div className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
