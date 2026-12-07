import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { FALLBACK_IMG, formatMoney } from "../lib/api";

export default function CartDrawer() {
  const navigate = useNavigate();
  const {
    cartOpen,
    setCartOpen,
    cartItems,
    cartTotal,
    updateCartQty,
    removeFromCart,
    checkoutCart,
    balance,
    me,
  } = useStore();
  const [busy, setBusy] = useState(false);

  if (!cartOpen) return null;

  async function handleCheckout() {
    setBusy(true);
    try {
      await checkoutCart(navigate);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setCartOpen(false);
      }}
    >
      <aside className="drawer-sheet" role="dialog" aria-label="Shopping bag">
        <div className="drawer-head">
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)", letterSpacing: "0.06em" }}>
              DIWALI SHOPPING BAG
            </div>
            <h3 style={{ margin: "2px 0 0", fontFamily: "Outfit, sans-serif" }}>
              Your Cart ({cartItems.reduce((s, i) => s + i.qty, 0)})
            </h3>
          </div>
          <button type="button" className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close bag">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {!cartItems.length ? (
            <div style={{ textAlign: "center", padding: "36px 12px" }}>
              <ShoppingBag size={42} style={{ margin: "0 auto 10px", color: "var(--accent)" }} />
              <h4 style={{ margin: "0 0 6px" }}>Your bag is empty</h4>
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                Explore Diwali Mega Sale deals and add your favorite items.
              </p>
            </div>
          ) : (
            cartItems.map(({ product, qty }) => (
              <div className="cart-row" key={product.id}>
                <img
                  src={product.imageUrl || FALLBACK_IMG}
                  alt={product.title}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMG;
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 13.5,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {product.title}
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {formatMoney(product.amount)} each
                  </div>
                  <div className="qty-control">
                    <button type="button" onClick={() => updateCartQty(product.id, -1)}>
                      −
                    </button>
                    <strong style={{ fontSize: 13, minWidth: 18, textAlign: "center" }}>{qty}</strong>
                    <button type="button" onClick={() => updateCartQty(product.id, 1)}>
                      +
                    </button>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>
                    {formatMoney(product.amount * qty)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(product.id)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--danger)",
                      marginTop: 8,
                      padding: 4,
                    }}
                    aria-label="Remove item"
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
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
              <span className="muted">Festive Delivery</span>
              <strong style={{ color: "var(--success)" }}>FREE</strong>
            </div>
            {me && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 6 }}>
                <span className="muted">Wallet Balance</span>
                <strong>{formatMoney(balance)}</strong>
              </div>
            )}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 16,
                fontWeight: 800,
                paddingTop: 8,
                borderTop: "1px solid var(--border-subtle)",
                marginBottom: 12,
              }}
            >
              <span>Total Payable</span>
              <span style={{ color: "var(--accent)" }}>{formatMoney(cartTotal)}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={busy}
              onClick={handleCheckout}
            >
              {busy ? "Placing Order…" : `Checkout • ${formatMoney(cartTotal)}`}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
