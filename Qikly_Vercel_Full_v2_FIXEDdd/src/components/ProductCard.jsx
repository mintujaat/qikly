import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, ShoppingCart } from "lucide-react";
import { useStore } from "../context/StoreContext";
import {
  FALLBACK_IMG,
  formatMoney,
  getDiscountPercent,
  getProductCategory,
} from "../lib/api";

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { wishlist, toggleWishlist, addToCart, buySingleProduct } = useStore();
  const isFav = wishlist.includes(product.id);
  const category = getProductCategory(product);
  const discount = getDiscountPercent(product.amount, product.mrp);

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
          {discount > 0 ? `${discount}% OFF` : product.badge || "DIWALI DEAL"}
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
        <span className="product-cat">{category}</span>
        <Link to={`/product/${encodeURIComponent(product.id)}`} className="product-title">
          {product.title}
        </Link>
        <div className="price-row">
          <span className="price-now">{formatMoney(product.amount)}</span>
          {product.mrp > product.amount && (
            <span className="price-mrp">{formatMoney(product.mrp)}</span>
          )}
        </div>
        <div className="product-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => addToCart(product.id)}
          >
            <ShoppingCart size={13} />
            <span>Add</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => buySingleProduct(product, navigate)}
          >
            Buy
          </button>
        </div>
      </div>
    </article>
  );
}
