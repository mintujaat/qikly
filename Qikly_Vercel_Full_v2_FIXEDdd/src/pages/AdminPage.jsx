import React, { useEffect, useState } from "react";
import {
  Download,
  Edit3,
  LogOut,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Upload,
} from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch, FALLBACK_IMG, fileToDataUrl, formatDate, formatMoney } from "../lib/api";

const EMPTY_PROD = {
  id: "",
  title: "",
  sku: "",
  brand: "Qikly",
  category: "Electronics",
  badge: "TRENDING",
  amount: "",
  mrp: "",
  stock: "50",
  lowStockThreshold: "5",
  deliveryText: "Free Express Delivery",
  imageUrl: "",
  sizesText: "Standard",
  colorsText: "Black, Silver",
  description: "",
  isFeatured: true,
  isTrending: true,
  isBestseller: false,
  active: true,
  notifyGroup: true,
};

const EMPTY_COUPON = {
  code: "",
  type: "percent",
  value: "10",
  minCart: "499",
  maxDiscount: "500",
  usageLimit: "0",
  perUserLimit: "1",
  firstOrderOnly: false,
  category: "",
  active: true,
};

export default function AdminPage() {
  const { showToast, refreshStore } = useStore();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);

  const [prod, setProd] = useState(EMPTY_PROD);
  const [catForm, setCatForm] = useState({ id: "", name: "", imageUrl: "", description: "", sortOrder: "1", active: true });
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [siteForm, setSiteForm] = useState({});
  const [bannersForm, setBannersForm] = useState([]);
  const [bcMsg, setBcMsg] = useState("");
  const [bcImgData, setBcImgData] = useState("");
  const [tgForm, setTgForm] = useState({});

  async function loadAdmin() {
    try {
      const d = await apiFetch("/api/admin/data");
      setData(d);
      setSiteForm(d.settings || {});
      setBannersForm(d.banners || []);
      setTgForm(d.telegram || {});
    } catch (err) {
      showToast(err.message);
    }
  }

  useEffect(() => {
    apiFetch("/api/admin/me")
      .then((r) => {
        if (r.authenticated) {
          setAuthed(true);
          loadAdmin();
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  async function login(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) });
      setAuthed(true);
      setPassword("");
      loadAdmin();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function uploadToR2(file, folder = "products") {
    const dataUrl = await fileToDataUrl(file);
    const res = await apiFetch("/api/admin/upload-image", {
      method: "POST",
      body: JSON.stringify({ image: dataUrl, folder }),
    });
    return res.imageUrl;
  }

  async function saveProduct(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/product", {
        method: "POST",
        body: JSON.stringify({
          ...prod,
          amount: Number(prod.amount),
          mrp: Number(prod.mrp || 0),
          stock: Number(prod.stock || 0),
          lowStockThreshold: Number(prod.lowStockThreshold || 5),
          variants: {
            sizes: prod.sizesText.split(",").map((s) => s.trim()).filter(Boolean),
            colors: prod.colorsText.split(",").map((s) => s.trim()).filter(Boolean),
          },
        }),
      });
      setProd(EMPTY_PROD);
      showToast("Product saved!");
      loadAdmin();
      refreshStore();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveCategory(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/category", { method: "POST", body: JSON.stringify(catForm) });
      setCatForm({ id: "", name: "", imageUrl: "", description: "", sortOrder: "1", active: true });
      showToast("Category saved!");
      loadAdmin();
      refreshStore();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function updateOrder(o, patch) {
    try {
      await apiFetch("/api/admin/order/update", { method: "POST", body: JSON.stringify({ id: o.id, ...patch }) });
      showToast("Order updated!");
      loadAdmin();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveCoupon(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/coupon", { method: "POST", body: JSON.stringify(couponForm) });
      setCouponForm(EMPTY_COUPON);
      showToast("Coupon saved!");
      loadAdmin();
    } catch (err) {
      showToast(err.message);
    }
  }

  if (checking) return <div className="container page-wrap"><div className="card card-pad muted">Checking admin…</div></div>;

  if (!authed) {
    return (
      <div className="container page-wrap" style={{ maxWidth: 420 }}>
        <div className="card card-pad" style={{ marginTop: 18 }}>
          <div style={{ textAlign: "center", marginBottom: 16 }}>
            <div className="brand-mark" style={{ margin: "0 auto 10px", width: 46, height: 46 }}><Shield size={22} /></div>
            <h1 className="page-title">Admin Dashboard</h1>
          </div>
          <form onSubmit={login} className="form-stack">
            <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin Password" required />
            <button type="submit" className="btn btn-primary btn-full">Unlock Dashboard</button>
          </form>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const maxDayRev = Math.max(1, ...(stats.revByDay || []).map((d) => d.revenue));
  const filteredOrders = (data?.orders || []).filter((o) => {
    const matchText = `${o.orderNumber} ${o.guestName} ${o.guestEmail} ${o.guestPhone}`.toLowerCase().includes(orderSearch.toLowerCase());
    const matchStatus = orderFilter === "all" || o.orderStatus === orderFilter;
    return matchText && matchStatus;
  });

  return (
    <div className="container page-wrap">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>Admin Dashboard</h1>
          <div className="muted" style={{ fontSize: 12 }}>
            Supabase ✅ • R2 {data?.r2?.configured ? "✅" : "⚠️"} • Telegram {data?.telegram?.botConfigured ? "✅" : "⚠️"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="icon-btn" onClick={loadAdmin}><RefreshCw size={16} /></button>
          <button type="button" className="icon-btn" onClick={async () => { await apiFetch("/api/admin/logout", { method: "POST", body: "{}" }); setAuthed(false); }}>
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <div className="chip-scroll" style={{ marginBottom: 14 }}>
        {[
          ["overview", "Overview"],
          ["products", `Products (${data?.products?.length || 0})`],
          ["categories", "Categories"],
          ["orders", `Orders (${data?.orders?.length || 0})`],
          ["customers", `Customers (${data?.users?.length || 0})`],
          ["coupons", "Coupons"],
          ["moderation", "Reviews & Returns"],
          ["content", "Banners & Settings"],
          ["telegram", "Telegram Bot"],
          ["logs", "Audit & Messages"],
        ].map(([k, lbl]) => (
          <button key={k} type="button" className={`cat-chip ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>
            {lbl}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === "overview" && data && (
        <div className="form-stack">
          <div className="kpi-grid">
            <div className="kpi-card"><div className="kpi-label">Total Revenue</div><div className="kpi-value">{formatMoney(stats.totalRevenue)}</div></div>
            <div className="kpi-card"><div className="kpi-label">Total Orders</div><div className="kpi-value">{stats.totalOrders}</div></div>
            <div className="kpi-card"><div className="kpi-label">Customers</div><div className="kpi-value">{stats.totalCustomers}</div></div>
            <div className="kpi-card"><div className="kpi-label">Products</div><div className="kpi-value">{stats.totalProducts}</div></div>
            <div className="kpi-card"><div className="kpi-label">Pending Orders</div><div className="kpi-value">{stats.pendingOrders}</div></div>
            <div className="kpi-card"><div className="kpi-label">Delivered</div><div className="kpi-value">{stats.deliveredOrders}</div></div>
            <div className="kpi-card"><div className="kpi-label">Cancelled</div><div className="kpi-value">{stats.cancelledOrders}</div></div>
            <div className="kpi-card"><div className="kpi-label">Low Stock</div><div className="kpi-value">{stats.lowStockCount}</div></div>
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 14px" }}>7-Day Revenue Chart</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 8, alignItems: "end", height: 140 }}>
              {(stats.revByDay || []).map((d) => (
                <div key={d.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700 }}>{d.revenue > 0 ? formatMoney(d.revenue) : ""}</div>
                  <div style={{ width: "100%", maxWidth: 36, height: `${Math.max(8, Math.round((d.revenue / maxDayRev) * 100))}%`, background: "linear-gradient(180deg, var(--primary), var(--primary-2))", borderRadius: 8 }} />
                  <div className="muted" style={{ fontSize: 11 }}>{d.label}</div>
                </div>
              ))}
            </div>
          </div>

          {stats.lowStockProducts?.length > 0 && (
            <div className="card card-pad">
              <h3 style={{ margin: "0 0 8px", color: "var(--warning)" }}>Low-Stock Alerts</h3>
              {stats.lowStockProducts.map((p) => (
                <div key={p.id} className="toggle-row">
                  <span>{p.title}</span>
                  <strong style={{ color: "var(--danger)" }}>{p.stock} left</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && data && (
        <div className="form-stack">
          <form onSubmit={saveProduct} className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>{prod.id ? "Edit Product" : "Add Product (R2 Image Storage)"}</h3>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                <Upload size={14} /> Upload Image to R2
                <input type="file" accept="image/*" hidden onChange={async (e) => { if (e.target.files?.[0]) { const url = await uploadToR2(e.target.files[0], "products"); setProd((p) => ({ ...p, imageUrl: url })); showToast("Uploaded to R2!"); } }} />
              </label>
              {prod.imageUrl && <img src={prod.imageUrl} alt="" style={{ width: 46, height: 46, borderRadius: 10, objectFit: "cover" }} />}
            </div>
            <input className="input" placeholder="Image URL (/api/media/... or https://...)" value={prod.imageUrl} onChange={(e) => setProd((p) => ({ ...p, imageUrl: e.target.value }))} required />
            <input className="input" placeholder="Product Title" value={prod.title} onChange={(e) => setProd((p) => ({ ...p, title: e.target.value }))} required />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input type="number" className="input" placeholder="Sale Price (₹)" value={prod.amount} onChange={(e) => setProd((p) => ({ ...p, amount: e.target.value }))} required />
              <input type="number" className="input" placeholder="MRP (₹)" value={prod.mrp} onChange={(e) => setProd((p) => ({ ...p, mrp: e.target.value }))} />
              <input type="number" className="input" placeholder="Stock" value={prod.stock} onChange={(e) => setProd((p) => ({ ...p, stock: e.target.value }))} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input className="input" placeholder="Category" value={prod.category} onChange={(e) => setProd((p) => ({ ...p, category: e.target.value }))} />
              <input className="input" placeholder="Brand" value={prod.brand} onChange={(e) => setProd((p) => ({ ...p, brand: e.target.value }))} />
              <input className="input" placeholder="SKU" value={prod.sku} onChange={(e) => setProd((p) => ({ ...p, sku: e.target.value }))} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input className="input" placeholder="Sizes (comma separated)" value={prod.sizesText} onChange={(e) => setProd((p) => ({ ...p, sizesText: e.target.value }))} />
              <input className="input" placeholder="Colors (comma separated)" value={prod.colorsText} onChange={(e) => setProd((p) => ({ ...p, colorsText: e.target.value }))} />
            </div>
            <textarea className="textarea" placeholder="Description" value={prod.description} onChange={(e) => setProd((p) => ({ ...p, description: e.target.value }))} />
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13 }}>
              <label><input type="checkbox" checked={prod.isFeatured} onChange={(e) => setProd((p) => ({ ...p, isFeatured: e.target.checked }))} /> Featured</label>
              <label><input type="checkbox" checked={prod.isTrending} onChange={(e) => setProd((p) => ({ ...p, isTrending: e.target.checked }))} /> Trending</label>
              <label><input type="checkbox" checked={prod.isBestseller} onChange={(e) => setProd((p) => ({ ...p, isBestseller: e.target.checked }))} /> Bestseller</label>
              <label><input type="checkbox" checked={prod.notifyGroup} onChange={(e) => setProd((p) => ({ ...p, notifyGroup: e.target.checked }))} /> Post to Telegram</label>
            </div>
            <button type="submit" className="btn btn-primary">{prod.id ? "Update Product" : "Add Product"}</button>
          </form>

          {(data.products || []).map((p) => (
            <div key={p.id} className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <img src={p.imageUrl || FALLBACK_IMG} alt="" style={{ width: 60, height: 60, borderRadius: 10, objectFit: "cover" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{p.title}</strong>
                <div className="muted" style={{ fontSize: 12.5 }}>{formatMoney(p.amount)} • Stock: {p.stock} • {p.category}</div>
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProd({ ...EMPTY_PROD, ...p, amount: String(p.amount), mrp: String(p.mrp || ""), stock: String(p.stock), sizesText: (p.variants?.sizes || []).join(", "), colorsText: (p.variants?.colors || []).join(", ") })}><Edit3 size={13} /> Edit</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await apiFetch("/api/admin/product/post-telegram", { method: "POST", body: JSON.stringify({ id: p.id }) }); showToast("Posted to Telegram!"); }}><Send size={13} /> Post TG</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-product", { method: "POST", body: JSON.stringify({ id: p.id }) }); loadAdmin(); refreshStore(); }}><Trash2 size={13} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CATEGORIES */}
      {tab === "categories" && data && (
        <div className="form-stack">
          <form onSubmit={saveCategory} className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Add / Edit Category</h3>
            <input className="input" placeholder="Category Name" value={catForm.name} onChange={(e) => setCatForm((c) => ({ ...c, name: e.target.value }))} required />
            <input className="input" placeholder="Image URL" value={catForm.imageUrl} onChange={(e) => setCatForm((c) => ({ ...c, imageUrl: e.target.value }))} />
            <input className="input" placeholder="Description" value={catForm.description} onChange={(e) => setCatForm((c) => ({ ...c, description: e.target.value }))} />
            <button type="submit" className="btn btn-primary">Save Category</button>
          </form>
          {(data.categories || []).map((c) => (
            <div key={c.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{c.name}</strong><div className="muted" style={{ fontSize: 12 }}>{c.description}</div></div>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-category", { method: "POST", body: JSON.stringify({ id: c.id }) }); loadAdmin(); refreshStore(); }}>Delete</button>
            </div>
          ))}
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && data && (
        <div className="form-stack">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input className="input" style={{ flex: 1 }} value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Search order #, name, email…" />
            <select className="sort-select" value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              {["Order Placed", "Payment Confirmed", "Processing", "Packed", "Shipped", "Out for Delivery", "Delivered", "Cancelled"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <a href="/api/admin/orders/export-csv" className="btn btn-ghost btn-sm"><Download size={14} /> CSV</a>
          </div>
          {filteredOrders.map((o) => (
            <div key={o.id} className="card card-pad form-stack">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>#{o.orderNumber} — {o.guestName}</strong>
                <strong style={{ color: "var(--accent)" }}>{formatMoney(o.totalAmount)} ({o.paymentMethod.toUpperCase()})</strong>
              </div>
              <div className="muted" style={{ fontSize: 12.5 }}>{o.guestEmail} • {o.guestPhone} • {formatDate(o.createdAt)}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <select className="select" value={o.orderStatus} onChange={(e) => updateOrder(o, { orderStatus: e.target.value })}>
                  {["Order Placed", "Payment Confirmed", "Processing", "Packed", "Shipped", "Out for Delivery", "Delivered", "Cancelled", "Returned"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const trk = window.prompt("Tracking Number:", o.trackingNumber || "");
                    const cr = window.prompt("Courier Name:", o.courierName || "Delhivery");
                    if (trk !== null) updateOrder(o, { trackingNumber: trk, courierName: cr, orderStatus: "Shipped" });
                  }}
                >
                  Add Tracking
                </button>
              </div>
              {o.paymentStatus === "paid" && (
                <button type="button" className="btn btn-danger btn-sm" onClick={async () => { if (window.confirm("Process Razorpay refund?")) { await apiFetch("/api/admin/order/refund", { method: "POST", body: JSON.stringify({ orderId: o.id }) }); showToast("Refunded!"); loadAdmin(); } }}>
                  Issue Refund
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* CUSTOMERS */}
      {tab === "customers" && data && (
        <div className="form-stack">
          <input className="input" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search customer…" />
          {(data.users || []).filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(userSearch.toLowerCase())).map((u) => (
            <div key={u.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{u.name}</strong><div className="muted" style={{ fontSize: 12.5 }}>{u.email} • {u.authProvider}</div></div>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/user/toggle", { method: "POST", body: JSON.stringify({ uid: u.id, active: u.active === false }) }); loadAdmin(); }}>
                {u.active === false ? "Enable" : "Disable"}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* COUPONS */}
      {tab === "coupons" && data && (
        <div className="form-stack">
          <form onSubmit={saveCoupon} className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Create / Update Coupon</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input className="input" placeholder="CODE (e.g. SAVE20)" value={couponForm.code} onChange={(e) => setCouponForm((c) => ({ ...c, code: e.target.value.toUpperCase() }))} required />
              <select className="select" value={couponForm.type} onChange={(e) => setCouponForm((c) => ({ ...c, type: e.target.value }))}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed (₹)</option>
                <option value="free_shipping">Free Shipping</option>
              </select>
              <input type="number" className="input" placeholder="Value" value={couponForm.value} onChange={(e) => setCouponForm((c) => ({ ...c, value: e.target.value }))} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <input type="number" className="input" placeholder="Min Cart (₹)" value={couponForm.minCart} onChange={(e) => setCouponForm((c) => ({ ...c, minCart: e.target.value }))} />
              <input type="number" className="input" placeholder="Max Discount (₹)" value={couponForm.maxDiscount} onChange={(e) => setCouponForm((c) => ({ ...c, maxDiscount: e.target.value }))} />
            </div>
            <button type="submit" className="btn btn-primary">Save Coupon</button>
          </form>
          {(data.coupons || []).map((c) => (
            <div key={c.code} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{c.code}</strong> <span className="muted">({c.type}: {c.value}, min ₹{c.min_cart ?? c.minCart})</span></div>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-coupon", { method: "POST", body: JSON.stringify({ code: c.code }) }); loadAdmin(); }}>Delete</button>
            </div>
          ))}
        </div>
      )}

      {/* REVIEWS, RETURNS & Q&A */}
      {tab === "moderation" && data && (
        <div className="form-stack">
          <h3>Return Requests ({data.returns?.length || 0})</h3>
          {(data.returns || []).map((r) => (
            <div key={r.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div><strong>{r.reason}</strong><div className="muted" style={{ fontSize: 12 }}>Status: {r.status} • ₹{r.refund_amount}</div></div>
              {r.status === "pending" && (
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="btn btn-success btn-sm" onClick={async () => { await apiFetch("/api/admin/return/action", { method: "POST", body: JSON.stringify({ id: r.id, status: "approved" }) }); loadAdmin(); }}>Approve</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/return/action", { method: "POST", body: JSON.stringify({ id: r.id, status: "rejected" }) }); loadAdmin(); }}>Reject</button>
                </div>
              )}
            </div>
          ))}
          <h3>Customer Questions ({data.questions?.length || 0})</h3>
          {(data.questions || []).map((q) => (
            <div key={q.id} className="card card-pad">
              <strong>Q: {q.question}</strong>
              <div className="muted" style={{ fontSize: 12.5 }}>{q.answer ? `A: ${q.answer}` : "Unanswered"}</div>
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={async () => { const ans = window.prompt("Answer:", q.answer || ""); if (ans !== null) { await apiFetch("/api/admin/question/answer", { method: "POST", body: JSON.stringify({ id: q.id, answer: ans }) }); loadAdmin(); } }}>Answer</button>
            </div>
          ))}
        </div>
      )}

      {/* BANNERS & SETTINGS */}
      {tab === "content" && data && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch("/api/admin/settings", { method: "POST", body: JSON.stringify(siteForm) });
            await apiFetch("/api/admin/banners", { method: "POST", body: JSON.stringify({ banners: bannersForm }) });
            showToast("Settings & banners saved!");
            refreshStore();
          }}
          className="card card-pad form-stack"
        >
          <h3 style={{ margin: 0 }}>Store, Shipping, GST & Payment Settings</h3>
          <input className="input" placeholder="Store Name" value={siteForm.siteName || ""} onChange={(e) => setSiteForm((s) => ({ ...s, siteName: e.target.value }))} />
          <input className="input" placeholder="Announcement Bar" value={siteForm.marqueeText || ""} onChange={(e) => setSiteForm((s) => ({ ...s, marqueeText: e.target.value }))} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
            <div className="field"><label>GST %</label><input type="number" className="input" value={siteForm.gstPercent ?? 18} onChange={(e) => setSiteForm((s) => ({ ...s, gstPercent: Number(e.target.value) }))} /></div>
            <div className="field"><label>Shipping (₹)</label><input type="number" className="input" value={siteForm.shippingCharge ?? 49} onChange={(e) => setSiteForm((s) => ({ ...s, shippingCharge: Number(e.target.value) }))} /></div>
            <div className="field"><label>Free Ship Above (₹)</label><input type="number" className="input" value={siteForm.freeShippingThreshold ?? 499} onChange={(e) => setSiteForm((s) => ({ ...s, freeShippingThreshold: Number(e.target.value) }))} /></div>
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13 }}>
            <label><input type="checkbox" checked={siteForm.codEnabled !== false} onChange={(e) => setSiteForm((s) => ({ ...s, codEnabled: e.target.checked }))} /> Enable COD</label>
            <label><input type="checkbox" checked={siteForm.razorpayEnabled !== false} onChange={(e) => setSiteForm((s) => ({ ...s, razorpayEnabled: e.target.checked }))} /> Enable Razorpay</label>
            <label><input type="checkbox" checked={!!siteForm.maintenanceMode} onChange={(e) => setSiteForm((s) => ({ ...s, maintenanceMode: e.target.checked }))} /> Maintenance Mode</label>
          </div>
          <input className="input" placeholder="Serviceable Pincodes (comma separated, blank = all India)" value={siteForm.serviceablePincodes || ""} onChange={(e) => setSiteForm((s) => ({ ...s, serviceablePincodes: e.target.value }))} />
          <textarea className="textarea" placeholder="About Us" value={siteForm.about || ""} onChange={(e) => setSiteForm((s) => ({ ...s, about: e.target.value }))} />
          <button type="submit" className="btn btn-primary">Save Settings</button>
        </form>
      )}

      {/* TELEGRAM BOT */}
      {tab === "telegram" && data && (
        <div className="form-stack">
          <div className="card card-pad">
            <h3 style={{ margin: "0 0 10px" }}>Telegram Webhook & Test</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={async () => { const r = await apiFetch("/api/admin/telegram/setup", { method: "POST", body: JSON.stringify({ webhookUrl: `${window.location.origin}/api/telegram/webhook` }) }); showToast(`Webhook set: ${r.webhookUrl}`); }}>Register Webhook</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await apiFetch("/api/admin/telegram/test", { method: "POST", body: "{}" }); showToast("Test sent!"); }}>Send Test Alert</button>
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch("/api/admin/telegram/broadcast", { method: "POST", body: JSON.stringify({ message: bcMsg, image: bcImgData || undefined }) });
              setBcMsg(""); setBcImgData(""); showToast("Broadcast sent!");
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>Broadcast to Group</h3>
            <textarea className="textarea" value={bcMsg} onChange={(e) => setBcMsg(e.target.value)} placeholder="Deal announcement…" required />
            <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) setBcImgData(await fileToDataUrl(e.target.files[0])); }} />
            <button type="submit" className="btn btn-primary">Send to Telegram Group</button>
          </form>
        </div>
      )}

      {/* AUDIT & CONTACT */}
      {tab === "logs" && data && (
        <div className="form-stack">
          <h3>Contact Inquiries ({data.contactMessages?.length || 0})</h3>
          {(data.contactMessages || []).map((m) => (
            <div key={m.id} className="card card-pad">
              <strong>{m.subject || "Inquiry"} — {m.name} ({m.email})</strong>
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{m.message}</p>
            </div>
          ))}
          <h3>Audit Logs ({data.auditLogs?.length || 0})</h3>
          {(data.auditLogs || []).slice(0, 30).map((a) => (
            <div key={a.id} className="card card-pad" style={{ fontSize: 12.5 }}>
              <strong>{a.action}</strong> • {a.target} <span className="muted">({formatDate(a.created_at)})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
