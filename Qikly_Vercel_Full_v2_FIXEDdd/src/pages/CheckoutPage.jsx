import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, CreditCard, MapPin, ShieldCheck, Truck } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, formatMoney } from "../lib/api";

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { me, cartItems, clearCart, settings, publicConfig, showToast } = useStore();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [guestName, setGuestName] = useState(me?.name || "");
  const [guestEmail, setGuestEmail] = useState(me?.email || "");
  const [guestPhone, setGuestPhone] = useState(me?.phone || "");

  const [address, setAddress] = useState({
    fullName: me?.name || "",
    phone: me?.phone || "",
    pincode: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    landmark: "",
  });

  const [shippingMethod, setShippingMethod] = useState("standard");
  const [paymentMethod, setPaymentMethod] = useState(settings?.razorpayEnabled !== false ? "razorpay" : "cod");
  const [couponCode, setCouponCode] = useState(params.get("coupon") || "");
  const [appliedCoupon, setAppliedCoupon] = useState(params.get("coupon") || "");
  const [summary, setSummary] = useState(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (me) {
      setGuestName(me.name || "");
      setGuestEmail(me.email || "");
      setGuestPhone(me.phone || "");
      apiFetch("/api/addresses")
        .then((d) => {
          const list = d.addresses || [];
          setSavedAddresses(list);
          const def = list.find((a) => a.isDefault) || list[0];
          if (def) setAddress(def);
        })
        .catch(() => {});
    }
  }, [me]);

  useEffect(() => {
    if (!cartItems.length) return;
    apiFetch("/api/checkout/preview", {
      method: "POST",
      body: JSON.stringify({
        items: cartItems.map((c) => ({ productId: c.productId, size: c.size, color: c.color, qty: c.qty })),
        couponCode: appliedCoupon,
        shippingMethod,
      }),
    })
      .then(setSummary)
      .catch((e) => showToast(e.message));
  }, [cartItems, appliedCoupon, shippingMethod]);

  if (!cartItems.length) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h2>No items in checkout</h2>
          <Link to="/products" className="btn btn-primary">Shop Now</Link>
        </div>
      </div>
    );
  }

  async function handlePlaceOrder(e) {
    e.preventDefault();
    if (placing) return;
    setPlacing(true);
    try {
      const payload = {
        items: cartItems.map((c) => ({ productId: c.productId, size: c.size, color: c.color, qty: c.qty })),
        guestName,
        guestEmail,
        guestPhone,
        address: { ...address, fullName: address.fullName || guestName, phone: address.phone || guestPhone },
        shippingMethod,
        paymentMethod,
        couponCode: appliedCoupon,
      };
      const res = await apiFetch("/api/checkout/create-order", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res.mode === "cod") {
        clearCart();
        navigate(`/payment/success?order=${encodeURIComponent(res.orderNumber)}&id=${encodeURIComponent(res.orderId)}`);
        return;
      }

      if (!window.Razorpay) {
        throw new Error("Razorpay payment script is loading. Please try again.");
      }

      const rzp = new window.Razorpay({
        key: publicConfig.razorpayKeyId,
        amount: res.amount,
        currency: "INR",
        name: settings?.siteName || "Qikly Shop",
        description: `Order ${res.orderNumber}`,
        order_id: res.razorpayOrderId,
        prefill: { name: guestName, email: guestEmail, contact: guestPhone },
        theme: { color: "#4f46e5" },
        handler: async (rzpResp) => {
          try {
            await apiFetch("/api/checkout/verify-razorpay", {
              method: "POST",
              body: JSON.stringify({ orderId: res.orderId, ...rzpResp }),
            });
            clearCart();
            navigate(`/payment/success?order=${encodeURIComponent(res.orderNumber)}&id=${encodeURIComponent(res.orderId)}`);
          } catch (err) {
            navigate(`/payment/failed?reason=${encodeURIComponent(err.message)}&order=${encodeURIComponent(res.orderNumber)}`);
          }
        },
        modal: {
          ondismiss: () => {
            setPlacing(false);
            showToast("Payment cancelled.");
          },
        },
      });
      rzp.on("payment.failed", (resp) => {
        navigate(`/payment/failed?reason=${encodeURIComponent(resp.error?.description || "Payment failed")}&order=${encodeURIComponent(res.orderNumber)}`);
      });
      rzp.open();
    } catch (err) {
      showToast(err.message);
      setPlacing(false);
    }
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">Secure Checkout</h1>
      <p className="muted" style={{ margin: "0 0 16px", fontSize: 13 }}>
        {me ? `Logged in as ${me.email}` : "Guest Checkout • Fast & Secure"}
      </p>

      <form onSubmit={handlePlaceOrder} className="pdp-grid">
        <div className="form-stack">
          {/* Step 1: Customer Info */}
          <div className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>1. Customer Information</h3>
            <div className="field">
              <label>Full Name</label>
              <input className="input" value={guestName} onChange={(e) => setGuestName(e.target.value)} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label>Email</label>
                <input type="email" className="input" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} required />
              </div>
              <div className="field">
                <label>Mobile Number</label>
                <input className="input" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} maxLength={10} required />
              </div>
            </div>
          </div>

          {/* Step 2: Delivery Address */}
          <div className="card card-pad form-stack">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                <MapPin size={17} style={{ color: "var(--accent)" }} /> 2. Delivery Address
              </h3>
              {me && (
                <Link to="/addresses" style={{ fontSize: 12.5, color: "var(--accent)", fontWeight: 700 }}>
                  Manage Saved
                </Link>
              )}
            </div>

            {savedAddresses.length > 0 && (
              <div className="chip-scroll">
                {savedAddresses.map((sa) => (
                  <button
                    key={sa.id}
                    type="button"
                    className={`cat-chip ${address.id === sa.id ? "active" : ""}`}
                    onClick={() => setAddress(sa)}
                  >
                    {sa.addressType}: {sa.pincode}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label>Recipient Name</label>
                <input className="input" value={address.fullName} onChange={(e) => setAddress((a) => ({ ...a, fullName: e.target.value }))} required />
              </div>
              <div className="field">
                <label>6-Digit Pincode</label>
                <input className="input" value={address.pincode} onChange={(e) => setAddress((a) => ({ ...a, pincode: e.target.value }))} maxLength={6} required />
              </div>
            </div>
            <div className="field">
              <label>House No, Building, Street</label>
              <input className="input" value={address.line1} onChange={(e) => setAddress((a) => ({ ...a, line1: e.target.value }))} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label>City</label>
                <input className="input" value={address.city} onChange={(e) => setAddress((a) => ({ ...a, city: e.target.value }))} required />
              </div>
              <div className="field">
                <label>State</label>
                <input className="input" value={address.state} onChange={(e) => setAddress((a) => ({ ...a, state: e.target.value }))} required />
              </div>
            </div>
          </div>

          {/* Step 3: Shipping Method */}
          <div className="card card-pad form-stack">
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
              <Truck size={17} style={{ color: "var(--accent)" }} /> 3. Shipping Method
            </h3>
            <label className="toggle-row" style={{ cursor: "pointer" }}>
              <div>
                <strong>Standard Delivery (3–5 Days)</strong>
                <div className="muted" style={{ fontSize: 12 }}>Free above ₹{settings?.freeShippingThreshold || 499}</div>
              </div>
              <input type="radio" name="ship" checked={shippingMethod === "standard"} onChange={() => setShippingMethod("standard")} />
            </label>
            <label className="toggle-row" style={{ cursor: "pointer" }}>
              <div>
                <strong>Express Delivery (1–2 Days)</strong>
                <div className="muted" style={{ fontSize: 12 }}>₹{settings?.expressShippingCharge || 99} flat fee</div>
              </div>
              <input type="radio" name="ship" checked={shippingMethod === "express"} onChange={() => setShippingMethod("express")} />
            </label>
          </div>

          {/* Step 4: Payment Method */}
          <div className="card card-pad form-stack">
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
              <CreditCard size={17} style={{ color: "var(--accent)" }} /> 4. Payment Method
            </h3>
            {settings?.razorpayEnabled !== false && (
              <label className="toggle-row" style={{ cursor: "pointer" }}>
                <div>
                  <strong>UPI / Credit & Debit Card / NetBanking / Wallets</strong>
                  <div className="muted" style={{ fontSize: 12 }}>100% Secure Razorpay Checkout</div>
                </div>
                <input type="radio" name="pay" checked={paymentMethod === "razorpay"} onChange={() => setPaymentMethod("razorpay")} />
              </label>
            )}
            {settings?.codEnabled !== false && (
              <label className="toggle-row" style={{ cursor: "pointer" }}>
                <div>
                  <strong>Cash on Delivery (COD)</strong>
                  <div className="muted" style={{ fontSize: 12 }}>Pay via cash or UPI at your doorstep</div>
                </div>
                <input type="radio" name="pay" checked={paymentMethod === "cod"} onChange={() => setPaymentMethod("cod")} />
              </label>
            )}
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <div className="card card-pad form-stack">
          <h3 style={{ margin: 0 }}>Order Summary</h3>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="input"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              style={{ flex: 1 }}
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAppliedCoupon(couponCode)}>
              Apply
            </button>
          </div>

          <div>
            {cartItems.map((c) => (
              <div key={`${c.productId}-${c.size}-${c.color}`} className="toggle-row" style={{ fontSize: 13 }}>
                <span>{c.product.title} × {c.qty}</span>
                <strong>{formatMoney(c.product.amount * c.qty)}</strong>
              </div>
            ))}
          </div>

          {summary && (
            <div>
              <div className="toggle-row">
                <span className="muted">Subtotal</span>
                <strong>{formatMoney(summary.subtotal)}</strong>
              </div>
              {summary.discountAmount > 0 && (
                <div className="toggle-row">
                  <span className="muted">Discount ({summary.couponCode})</span>
                  <strong style={{ color: "var(--success)" }}>−{formatMoney(summary.discountAmount)}</strong>
                </div>
              )}
              <div className="toggle-row">
                <span className="muted">Shipping</span>
                <strong>{summary.shippingFee === 0 ? "FREE" : formatMoney(summary.shippingFee)}</strong>
              </div>
              <div className="toggle-row">
                <span className="muted">GST ({summary.gstPercent}% {summary.taxIncluded ? "incl." : ""})</span>
                <strong>{formatMoney(summary.taxAmount)}</strong>
              </div>
              <div className="toggle-row" style={{ fontSize: 18 }}>
                <strong>Total Payable</strong>
                <strong style={{ color: "var(--accent)" }}>{formatMoney(summary.totalAmount)}</strong>
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={placing}>
            <CheckCircle2 size={17} />
            {placing ? "Processing Order…" : paymentMethod === "cod" ? "Place COD Order" : `Pay ${formatMoney(summary?.totalAmount || 0)}`}
          </button>

          <div className="muted" style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
            <ShieldCheck size={14} style={{ color: "var(--success)" }} /> Server-verified prices, stock & payment signature
          </div>
        </div>
      </form>
    </div>
  );
}
