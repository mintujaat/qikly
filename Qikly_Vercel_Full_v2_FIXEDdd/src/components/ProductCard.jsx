import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, ShoppingCart, Star } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { FALLBACK_IMG, formatMoney, getDiscountPercent } from "../lib/api";

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { wishlist, toggleWishlist, addToCart } = useStore();
  const isFav = wishlist.includes(product.id);
  const discount = getDiscountPercent(product.amount, product.mrp);
  const outOfStock = Number(product.stock || 0) <= 0;

  return (
    <article className="product-card">
      <div className="product-media">
        <Link to={`/product/${encodeURIComponent(product.id)}`}>
          <img
            src={product.imageUrl || FALLBACK_IMG}
            alt={product.title}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = FALLBACK_IMG;
            }}
          />
        </Link>
        <span className="discount-tag">
          {outOfStock ? "OUT OF STOCK" : discount > 0 ? `${discount}% OFF` : product.badge || "NEW"}
        </span>
        <button
          type="button"
          className={`wish-fab ${isFav ? "active" : ""}`}
          onClick={() => toggleWishlist(product.id)}
          aria-label="Save to wishlist"
        >
          <Heart size={15} fill={isFav ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="product-body">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 4 }}>
          <span className="product-cat">{product.category}</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 2, fontSize: 11, fontWeight: 700, color: "var(--warning)" }}>
            <Star size={11} fill="currentColor" /> {Number(product.avgRating || 4.5).toFixed(1)}
          </span>
        </div>

        <Link to={`/product/${encodeURIComponent(product.id)}`} className="product-title">
          {product.title}
        </Link>

        <div className="price-row">
          <span className="price-now">{formatMoney(product.amount)}</span>
          {product.mrp > product.amount && <span className="price-mrp">{formatMoney(product.mrp)}</span>}
        </div>

        <div className="product-actions">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={outOfStock}
            onClick={() => addToCart(product)}
          >
            <ShoppingCart size={13} />
            <span>Add</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={outOfStock}
            onClick={() => {
              if (addToCart(product)) navigate("/checkout");
            }}
          >
            Buy
          </button>
        </div>
      </div>
    </article>
  );
}
