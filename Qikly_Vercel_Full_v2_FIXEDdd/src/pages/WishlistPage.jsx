import React from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { FALLBACK_IMG, formatMoney } from "../lib/api";

export default function WishlistPage() {
  const { wishlist, products, toggleWishlist, addToCart } = useStore();
  const savedProducts = wishlist.map((id) => products.find((p) => p.id === id)).filter(Boolean);

  if (!savedProducts.length) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 42 }}>
          <Heart size={46} style={{ margin: "0 auto 12px", color: "var(--accent)" }} />
          <h2 style={{ margin: "0 0 6px" }}>Your Wishlist is Empty</h2>
          <p className="muted" style={{ margin: "0 0 18px" }}>
            Tap the heart icon on any product to save it for later.
          </p>
          <Link to="/products" className="btn btn-primary">
            Explore Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">My Wishlist ({savedProducts.length})</h1>
      <div className="product-grid" style={{ marginTop: 14 }}>
        {savedProducts.map((p) => {
          const unavailable = p.stock <= 0;
          return (
            <div key={p.id} className="product-card">
              <div className="product-media">
                <Link to={`/product/${encodeURIComponent(p.id)}`}>
                  <img src={p.imageUrl || FALLBACK_IMG} alt={p.title} />
                </Link>
                {unavailable && <span className="discount-tag">UNAVAILABLE</span>}
              </div>
              <div className="product-body">
                <Link to={`/product/${encodeURIComponent(p.id)}`} className="product-title">
                  {p.title}
                </Link>
                <div className="price-row">
                  <span className="price-now">{formatMoney(p.amount)}</span>
                </div>
                <div className="product-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={unavailable}
                    onClick={() => {
                      if (addToCart(p)) toggleWishlist(p.id);
                    }}
                  >
                    <ShoppingCart size={13} /> Move
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => toggleWishlist(p.id)}>
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
