import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, FALLBACK_IMG, formatMoney } from "../lib/api";

export default function CartPage() {
  const navigate = useNavigate();
  const { cartItems, updateCartQty, removeFromCart, showToast } = useStore();
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (!cartItems.length) {
      setSummary(null);
      return;
    }
    apiFetch("/api/checkout/preview", {
      method: "POST",
      body: JSON.stringify({
        items: cartItems.map((c) => ({ productId: c.productId, size: c.size, color: c.color, qty: c.qty })),
        couponCode: appliedCoupon,
      }),
    })
      .then(setSummary)
      .catch(() => {});
  }, [cartItems, appliedCoupon]);

  async function applyCoupon(e) {
    e.preventDefault();
    try {
      const res = await apiFetch("/api/coupons/validate", {
        method: "POST",
        body: JSON.stringify({
          code: couponCode,
          items: cartItems.map((c) => ({ productId: c.productId, size: c.size, color: c.color, qty: c.qty })),
        }),
      });
      setAppliedCoupon(res.couponCode || couponCode.toUpperCase());
      setSummary(res);
      showToast(`Coupon ${res.couponCode} applied! Saved ${formatMoney(res.discountAmount)}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  if (!cartItems.length) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 42 }}>
          <ShoppingBag size={46} style={{ margin: "0 auto 12px", color: "var(--accent)" }} />
          <h2 style={{ margin: "0 0 6px" }}>Your Shopping Cart is Empty</h2>
          <p className="muted" style={{ margin: "0 0 18px" }}>
            Discover our latest electronics, fashion & home essentials.
          </p>
          <Link to="/products" className="btn btn-primary">
            Start Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">Shopping Cart ({cartItems.reduce((s, i) => s + i.qty, 0)})</h1>

      <div className="pdp-grid" style={{ marginTop: 14 }}>
        <div className="form-stack">
          {cartItems.map(({ product, size, color, qty }) => (
            <div key={`${product.id}-${size}-${color}`} className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <Link to={`/product/${encodeURIComponent(product.id)}`}>
                <img
                  src={product.imageUrl || FALLBACK_IMG}
                  alt={product.title}
                  style={{ width: 76, height: 76, borderRadius: 12, objectFit: "cover" }}
                />
              </Link>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link to={`/product/${encodeURIComponent(product.id)}`} style={{ fontWeight: 700, fontSize: 14.5 }}>
                  {product.title}
                </Link>
                {(size || color) && (
                  <div className="muted" style={{ fontSize: 12 }}>
                    {[size, color].filter(Boolean).join(" • ")}
                  </div>
                )}
                <div style={{ fontWeight: 800, color: "var(--accent)", marginTop: 4 }}>
                  {formatMoney(product.amount)}
                </div>
                <div className="qty-control">
                  <button type="button" onClick={() => updateCartQty(product.id, size, color, -1)}>−</button>
                  <strong style={{ minWidth: 20, textAlign: "center" }}>{qty}</strong>
                  <button type="button" onClick={() => updateCartQty(product.id, size, color, 1)}>+</button>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <strong>{formatMoney(product.amount * qty)}</strong>
                <div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(product.id, size, color)}
                    style={{ background: "none", border: "none", color: "var(--danger)", marginTop: 10 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="card card-pad form-stack">
          <h3 style={{ margin: 0 }}>Order Summary</h3>

          <form onSubmit={applyCoupon} style={{ display: "flex", gap: 8 }}>
            <input
              className="input"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Coupon code (e.g. WELCOME10)"
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-ghost btn-sm">
              <Tag size={14} /> Apply
            </button>
          </form>

          {summary && (
            <div>
              <div className="toggle-row">
                <span className="muted">Subtotal</span>
                <strong>{formatMoney(summary.subtotal)}</strong>
              </div>
              {summary.discountAmount > 0 && (
                <div className="toggle-row">
                  <span className="muted">Coupon ({summary.couponCode})</span>
                  <strong style={{ color: "var(--success)" }}>−{formatMoney(summary.discountAmount)}</strong>
                </div>
              )}
              <div className="toggle-row">
                <span className="muted">Shipping</span>
                <strong>{summary.shippingFee === 0 ? "FREE" : formatMoney(summary.shippingFee)}</strong>
              </div>
              <div className="toggle-row">
                <span className="muted">GST ({summary.gstPercent}% {summary.taxIncluded ? "incl." : "extra"})</span>
                <strong>{formatMoney(summary.taxAmount)}</strong>
              </div>
              <div className="toggle-row" style={{ fontSize: 17 }}>
                <strong>Total Payable</strong>
                <strong style={{ color: "var(--accent)" }}>{formatMoney(summary.totalAmount)}</strong>
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => navigate(`/checkout${appliedCoupon ? `?coupon=${encodeURIComponent(appliedCoupon)}` : ""}`)}
          >
            Proceed to Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
