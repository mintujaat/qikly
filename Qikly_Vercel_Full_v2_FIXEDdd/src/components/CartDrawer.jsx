import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { FALLBACK_IMG, formatMoney } from "../lib/api";

export default function CartDrawer() {
  const navigate = useNavigate();
  const { cartOpen, setCartOpen, cartItems, cartSubtotal, updateCartQty, removeFromCart } = useStore();

  if (!cartOpen) return null;

  return (
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <aside className="drawer-sheet" role="dialog" aria-label="Shopping cart">
        <div className="drawer-head">
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)", letterSpacing: "0.06em" }}>
              SHOPPING CART
            </div>
            <h3 style={{ margin: "2px 0 0", fontFamily: "Plus Jakarta Sans, sans-serif" }}>
              Your Bag ({cartItems.reduce((s, i) => s + i.qty, 0)})
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {!cartItems.length ? (
            <div style={{ textAlign: "center", padding: "36px 12px" }}>
              <ShoppingBag size={42} style={{ margin: "0 auto 10px", color: "var(--accent)" }} />
              <h4 style={{ margin: "0 0 6px" }}>Your cart is empty</h4>
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                Explore products and add items to your cart.
              </p>
            </div>
          ) : (
            cartItems.map(({ product, size, color, qty }) => (
              <div className="cart-row" key={`${product.id}-${size}-${color}`}>
                <img
                  src={product.imageUrl || FALLBACK_IMG}
                  alt={product.title}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMG;
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {product.title}
                  </div>
                  {(size || color) && (
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {[size, color].filter(Boolean).join(" • ")}
                    </div>
                  )}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {formatMoney(product.amount)} each
                  </div>
                  <div className="qty-control">
                    <button type="button" onClick={() => updateCartQty(product.id, size, color, -1)}>
                      −
                    </button>
                    <strong style={{ fontSize: 13, minWidth: 18, textAlign: "center" }}>{qty}</strong>
                    <button type="button" onClick={() => updateCartQty(product.id, size, color, 1)}>
                      +
                    </button>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{formatMoney(product.amount * qty)}</div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(product.id, size, color)}
                    style={{ background: "none", border: "none", color: "var(--danger)", marginTop: 8, padding: 4 }}
                    aria-label="Remove"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="drawer-foot">
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800, marginBottom: 12 }}>
              <span>Subtotal</span>
              <span style={{ color: "var(--accent)" }}>{formatMoney(cartSubtotal)}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <Link to="/cart" className="btn btn-ghost" onClick={() => setCartOpen(false)}>
                View Cart
              </Link>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setCartOpen(false);
                  navigate("/checkout");
                }}
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
