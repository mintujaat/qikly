import React, { useEffect, useState } from "react";
import {
  Cloud,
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

const EMPTY_PRODUCT = {
  id: "",
  title: "",
  category: "Deals",
  badge: "TRENDING",
  amount: "",
  mrp: "",
  stock: "50",
  deliveryText: "Free Express Delivery",
  imageUrl: "",
  description: "",
  active: true,
  notifyGroup: true,
};

export default function AdminPage() {
  const { showToast, refreshStore } = useStore();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const [prod, setProd] = useState(EMPTY_PRODUCT);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  const [bcMsg, setBcMsg] = useState("");
  const [bcImgData, setBcImgData] = useState("");
  const [bcSending, setBcSending] = useState(false);
  const [tgForm, setTgForm] = useState({
    notifyOrders: true,
    notifyProducts: true,
    notifySignups: true,
    notifyDeposits: true,
    notifySettings: true,
    groupIdOverride: "",
  });

  const [siteForm, setSiteForm] = useState({});
  const [botForm, setBotForm] = useState({});
  const [userSearch, setUserSearch] = useState("");

  async function loadAdminData() {
    setLoading(true);
    try {
      const d = await apiFetch("/api/admin/data");
      setData(d);
      setSiteForm(d.settings || {});
      setBotForm(d.chatbot || {});
      if (d.telegram) {
        setTgForm({
          notifyOrders: d.telegram.notifyOrders !== false,
          notifyProducts: d.telegram.notifyProducts !== false,
          notifySignups: d.telegram.notifySignups !== false,
          notifyDeposits: d.telegram.notifyDeposits !== false,
          notifySettings: d.telegram.notifySettings !== false,
          groupIdOverride: d.telegram.groupIdOverride || "",
        });
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiFetch("/api/admin/me")
      .then((r) => {
        if (r.authenticated) {
          setAuthed(true);
          loadAdminData();
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) });
      setAuthed(true);
      setPassword("");
      showToast("Admin panel unlocked");
      loadAdminData();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleLogout() {
    await apiFetch("/api/admin/logout", { method: "POST", body: "{}" }).catch(() => {});
    setAuthed(false);
    setData(null);
    showToast("Admin logged out.");
  }

  async function handleProductImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiFetch("/api/admin/upload-image", {
        method: "POST",
        body: JSON.stringify({ image: dataUrl, name: prod.title || "product", folder: "products" }),
      });
      setProd((prev) => ({ ...prev, imageUrl: res.imageUrl }));
      showToast("Uploaded to Cloudflare R2!");
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSavingProd(true);
    try {
      await apiFetch("/api/admin/product", {
        method: "POST",
        body: JSON.stringify({
          ...prod,
          amount: Number(prod.amount || 0),
          mrp: Number(prod.mrp || 0),
          stock: Number(prod.stock || 50),
        }),
      });
      showToast(prod.id ? "Product updated!" : "Product added!");
      setProd(EMPTY_PRODUCT);
      await loadAdminData();
      await refreshStore();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingProd(false);
    }
  }

  async function handleDeleteProduct(id, title) {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      await apiFetch("/api/admin/delete-product", { method: "POST", body: JSON.stringify({ id }) });
      showToast("Product deleted.");
      await loadAdminData();
      await refreshStore();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handlePostProductToTelegram(id) {
    try {
      await apiFetch("/api/admin/product/post-telegram", { method: "POST", body: JSON.stringify({ id }) });
      showToast("Posted product to Telegram group!");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSetupWebhook() {
    try {
      const webhookUrl = `${window.location.origin}/api/telegram/webhook`;
      const r = await apiFetch("/api/admin/telegram/setup", {
        method: "POST",
        body: JSON.stringify({ webhookUrl }),
      });
      showToast(`Webhook set: ${r.webhookUrl}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleTestTelegram() {
    try {
      await apiFetch("/api/admin/telegram/test", { method: "POST", body: "{}" });
      showToast("Test message sent to Telegram group!");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSaveTelegramSettings(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/telegram/settings", { method: "POST", body: JSON.stringify(tgForm) });
      showToast("Telegram settings saved.");
      loadAdminData();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleBroadcast(e) {
    e.preventDefault();
    if (!bcMsg.trim()) return showToast("Write a message first.");
    setBcSending(true);
    try {
      await apiFetch("/api/admin/telegram/broadcast", {
        method: "POST",
        body: JSON.stringify({ message: bcMsg, image: bcImgData || undefined }),
      });
      setBcMsg("");
      setBcImgData("");
      showToast("Broadcast posted to Telegram group!");
    } catch (err) {
      showToast(err.message);
    } finally {
      setBcSending(false);
    }
  }

  async function handleAdjustBalance(uid, direction) {
    const amt = window.prompt(`Enter amount (INR) to ${direction}:`);
    if (!amt || Number(amt) <= 0) return;
    try {
      await apiFetch("/api/admin/user/adjust-balance", {
        method: "POST",
        body: JSON.stringify({ uid, amount: Number(amt), direction }),
      });
      showToast("User balance updated.");
      loadAdminData();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleToggleUser(uid, active) {
    try {
      await apiFetch("/api/admin/user/toggle", { method: "POST", body: JSON.stringify({ uid, active }) });
      showToast(active ? "User enabled." : "User disabled.");
      loadAdminData();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleSaveSite(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/settings", { method: "POST", body: JSON.stringify(siteForm) });
      await apiFetch("/api/admin/chatbot", { method: "POST", body: JSON.stringify(botForm) });
      showToast("Store settings saved!");
      await refreshStore();
    } catch (err) {
      showToast(err.message);
    }
  }

  if (checking) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad muted">Checking admin session…</div>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="container page-wrap" style={{ maxWidth: 420 }}>
        <div className="card card-pad" style={{ marginTop: 18 }}>
          <div style={{ textAlign: "center", marginBottom: 16 }}>
            <div className="brand-mark" style={{ margin: "0 auto 10px", width: 46, height: 46 }}>
              <Shield size={22} />
            </div>
            <h1 className="page-title" style={{ margin: 0 }}>
              Admin Login
            </h1>
            <p className="muted" style={{ fontSize: 13, margin: "4px 0 0" }}>
              Manage products, R2 media, Telegram bot & orders.
            </p>
          </div>
          <form onSubmit={handleLogin} className="form-stack">
            <div className="field">
              <label>Admin Password</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter ADMIN_PASSWORD"
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-full">
              Unlock Admin Panel
            </button>
          </form>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const filteredUsers = (data?.users || []).filter((u) =>
    `${u.name || ""} ${u.email || ""}`.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="container page-wrap">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>
            Admin Control
          </h1>
          <div className="muted" style={{ fontSize: 12 }}>
            Supabase ✅ • R2: {data?.r2?.configured ? "✅" : "⚠️"} • Telegram:{" "}
            {data?.telegram?.botConfigured ? "✅" : "⚠️"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="icon-btn" onClick={loadAdminData} aria-label="Refresh">
            <RefreshCw size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Logout">
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <div className="chip-scroll" style={{ marginBottom: 14 }}>
        {[
          ["overview", "Overview"],
          ["products", `Products (${data?.products?.length || 0})`],
          ["telegram", "Telegram Bot"],
          ["orders", `Orders (${data?.orders?.length || 0})`],
          ["users", `Users (${data?.users?.length || 0})`],
          ["settings", "Site & AI"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`cat-chip ${tab === key ? "active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !data && <div className="card card-pad muted">Loading admin data…</div>}

      {tab === "overview" && data && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">Customers</div>
              <div className="kpi-value">{stats.users || 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Active Products</div>
              <div className="kpi-value">{stats.activeProducts || 0}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Orders</div>
              <div className="kpi-value">{formatMoney(stats.ordersTotal || 0)}</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Deposits</div>
              <div className="kpi-value">{formatMoney(stats.depositTotal || 0)}</div>
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px", display: "flex", alignItems: "center", gap: 8 }}>
              <Cloud size={18} style={{ color: "var(--accent)" }} /> Infrastructure Status
            </h3>
            <div className="toggle-row">
              <span>Database</span>
              <strong>✅ Supabase PostgreSQL</strong>
            </div>
            <div className="toggle-row">
              <span>Cloudflare R2 Bucket</span>
              <strong>{data.r2?.configured ? `✅ ${data.r2.bucket}` : "❌ Missing R2 env vars"}</strong>
            </div>
            <div className="toggle-row">
              <span>Telegram Bot Token</span>
              <strong>{data.telegram?.botConfigured ? "✅ Configured" : "❌ Missing TELEGRAM_BOT_TOKEN"}</strong>
            </div>
            <div className="toggle-row">
              <span>Telegram Group Alerts</span>
              <strong>{data.telegram?.groupConfigured ? "✅ Connected" : "⚠️ Set TELEGRAM_GROUP_ID"}</strong>
            </div>
          </div>
        </>
      )}

      {tab === "products" && data && (
        <div className="form-stack">
          <div className="card card-pad">
            <h3 style={{ margin: "0 0 12px" }}>
              {prod.id ? "Edit Product" : "Add New Product (Cloudflare R2)"}
            </h3>
            <form onSubmit={handleSaveProduct} className="form-stack">
              <div className="field">
                <label>Product Photo (Uploads to Cloudflare R2)</label>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                    <Upload size={15} /> {uploadingImg ? "Uploading to R2…" : "Pick Image"}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={handleProductImageUpload}
                      disabled={uploadingImg}
                    />
                  </label>
                  {prod.imageUrl && (
                    <img
                      src={prod.imageUrl}
                      alt="Preview"
                      style={{ width: 48, height: 48, borderRadius: 10, objectFit: "cover" }}
                    />
                  )}
                </div>
                <input
                  className="input"
                  style={{ marginTop: 8 }}
                  value={prod.imageUrl}
                  onChange={(e) => setProd((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="/api/media/products/... or https://..."
                  required
                />
              </div>

              <div className="field">
                <label>Product Title</label>
                <input
                  className="input"
                  value={prod.title}
                  onChange={(e) => setProd((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Pro ANC Wireless Earbuds"
                  required
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div className="field">
                  <label>Sale Price (₹)</label>
                  <input
                    type="number"
                    className="input"
                    value={prod.amount}
                    onChange={(e) => setProd((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="999"
                    required
                  />
                </div>
                <div className="field">
                  <label>Original MRP (₹)</label>
                  <input
                    type="number"
                    className="input"
                    value={prod.mrp}
                    onChange={(e) => setProd((p) => ({ ...p, mrp: e.target.value }))}
                    placeholder="1999"
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div className="field">
                  <label>Category</label>
                  <select
                    className="select"
                    value={prod.category}
                    onChange={(e) => setProd((p) => ({ ...p, category: e.target.value }))}
                  >
                    <option value="Deals">Deals</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Fashion">Fashion</option>
                    <option value="Home">Home</option>
                    <option value="Beauty">Beauty</option>
                    <option value="Kids">Kids</option>
                  </select>
                </div>
                <div className="field">
                  <label>Badge Label</label>
                  <input
                    className="input"
                    value={prod.badge}
                    onChange={(e) => setProd((p) => ({ ...p, badge: e.target.value }))}
                    placeholder="TRENDING"
                  />
                </div>
              </div>

              <div className="field">
                <label>Description</label>
                <textarea
                  className="textarea"
                  value={prod.description}
                  onChange={(e) => setProd((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Key features, specs, warranty..."
                />
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                <input
                  type="checkbox"
                  checked={prod.active !== false}
                  onChange={(e) => setProd((p) => ({ ...p, active: e.target.checked }))}
                />
                Visible on storefront
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
                <input
                  type="checkbox"
                  checked={prod.notifyGroup !== false}
                  onChange={(e) => setProd((p) => ({ ...p, notifyGroup: e.target.checked }))}
                />
                Auto-post product to Telegram Group
              </label>

              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={savingProd}>
                  {savingProd ? "Saving…" : prod.id ? "Update Product" : "Add Product"}
                </button>
                {prod.id && (
                  <button type="button" className="btn btn-ghost" onClick={() => setProd(EMPTY_PRODUCT)}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <h3 style={{ margin: "6px 0 0" }}>All Products ({data.products?.length || 0})</h3>
          {(data.products || []).map((p) => (
            <div key={p.id} className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <img
                src={p.imageUrl || FALLBACK_IMG}
                alt={p.title}
                style={{ width: 64, height: 64, borderRadius: 12, objectFit: "cover", flexShrink: 0 }}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_IMG;
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong
                  style={{
                    display: "block",
                    fontSize: 14,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {p.title}
                </strong>
                <div style={{ fontSize: 13, color: "var(--accent)", fontWeight: 700 }}>
                  {formatMoney(p.amount)} • {p.category || "Deals"} • {p.active === false ? "Hidden" : "Live"}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setProd({
                        ...EMPTY_PRODUCT,
                        ...p,
                        amount: String(p.amount || ""),
                        mrp: p.mrp ? String(p.mrp) : "",
                        stock: String(p.stock ?? 50),
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handlePostProductToTelegram(p.id)}
                  >
                    <Send size={13} /> Post TG
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteProduct(p.id, p.title)}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "telegram" && data && (
        <div className="form-stack">
          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px", display: "flex", alignItems: "center", gap: 8 }}>
              <Send size={18} style={{ color: "var(--accent)" }} /> Telegram Bot Setup
            </h3>
            <p className="muted" style={{ fontSize: 13, margin: "0 0 12px" }}>
              Add <code>TELEGRAM_BOT_TOKEN</code>, <code>TELEGRAM_ADMIN_IDS</code>, and{" "}
              <code>TELEGRAM_GROUP_ID</code> in Vercel Env, then click Register Webhook once.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSetupWebhook}>
                Register Webhook
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleTestTelegram}>
                Send Test Alert
              </button>
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 10px" }}>Broadcast to Telegram Group</h3>
            <form onSubmit={handleBroadcast} className="form-stack">
              <div className="field">
                <label>Announcement Message</label>
                <textarea
                  className="textarea"
                  value={bcMsg}
                  onChange={(e) => setBcMsg(e.target.value)}
                  placeholder="Flash Sale Live! Up to 50% OFF on electronics…"
                  required
                />
              </div>
              <div className="field">
                <label>Optional Photo (Uploads to R2)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBcImgData(await fileToDataUrl(f));
                  }}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={bcSending}>
                {bcSending ? "Sending…" : "📢 Post to Telegram Group"}
              </button>
            </form>
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px" }}>Auto-Post Site Events to Group</h3>
            <form onSubmit={handleSaveTelegramSettings} className="form-stack">
              {[
                ["notifyOrders", "New Product Orders"],
                ["notifyProducts", "Product Add / Update / Delete"],
                ["notifySignups", "New Customer Signups"],
                ["notifyDeposits", "Razorpay Wallet Deposits"],
                ["notifySettings", "Banner & Store Setting Updates"],
              ].map(([key, label]) => (
                <label key={key} className="toggle-row" style={{ cursor: "pointer" }}>
                  <span style={{ fontSize: 13.5 }}>{label}</span>
                  <input
                    type="checkbox"
                    checked={!!tgForm[key]}
                    onChange={(e) => setTgForm((prev) => ({ ...prev, [key]: e.target.checked }))}
                  />
                </label>
              ))}
              <div className="field">
                <label>Group / Channel ID Override (optional)</label>
                <input
                  className="input"
                  value={tgForm.groupIdOverride}
                  onChange={(e) => setTgForm((prev) => ({ ...prev, groupIdOverride: e.target.value }))}
                  placeholder={data.telegram?.defaultGroupId || "-1001234567890"}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-full">
                Save Telegram Settings
              </button>
            </form>
          </div>

          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px" }}>Telegram Bot Commands</h3>
            <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.75 }}>
              <div>
                <strong>Add Product + R2 Photo:</strong> Send photo to bot with caption:
                <br />
                <code>/addproduct Title | Price | Category | Description | MRP</code>
              </div>
              <div><code>/products</code> — Manage products (Delete / Hide / Post)</div>
              <div><code>/delproduct &lt;id&gt;</code> — Delete product</div>
              <div><code>/editprice &lt;id&gt; &lt;price&gt;</code> — Update price & notify group</div>
              <div><code>/broadcast &lt;msg&gt;</code> — Post announcement to group</div>
              <div><code>/setbanner Title | Subtitle</code> — Update hero banner live</div>
              <div><code>/setmarquee Text</code> — Update top announcement ticker</div>
              <div><code>/stats</code>, <code>/orders</code>, <code>/myid</code></div>
            </div>
          </div>
        </div>
      )}

      {tab === "orders" && data && (
        <div className="form-stack">
          {!(data.orders || []).length ? (
            <div className="card card-pad muted">No orders yet.</div>
          ) : (
            data.orders.map((o) => {
              const u = (data.users || []).find((x) => x.id === o.uid);
              return (
                <div key={o.id} className="card card-pad">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong>{o.productTitle || "Order"}</strong>
                    <strong style={{ color: "var(--accent)" }}>{formatMoney(o.amount)}</strong>
                  </div>
                  <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                    Customer: {u?.name || o.uid} ({u?.email || "—"})
                  </div>
                  <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                    {formatDate(o.createdAt)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "users" && data && (
        <div className="form-stack">
          <input
            className="input"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search customer by name or email…"
          />
          {filteredUsers.map((u) => (
            <div key={u.id} className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{u.name || "Customer"}</strong>
                <strong style={{ color: "var(--accent)" }}>{formatMoney(u.balance)}</strong>
              </div>
              <div className="muted" style={{ fontSize: 12.5 }}>
                {u.email} {u.phone ? `• ${u.phone}` : ""}
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={() => handleAdjustBalance(u.id, "add")}
                >
                  + Add Balance
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleAdjustBalance(u.id, "subtract")}
                >
                  − Deduct
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleToggleUser(u.id, u.active === false)}
                >
                  {u.active === false ? "Enable" : "Disable"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "settings" && data && (
        <form onSubmit={handleSaveSite} className="card card-pad form-stack">
          <h3 style={{ margin: 0 }}>Store Branding & Hero Banner</h3>
          <div className="field">
            <label>Store Name</label>
            <input
              className="input"
              value={siteForm.siteName || ""}
              onChange={(e) => setSiteForm((s) => ({ ...s, siteName: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Hero Title</label>
            <input
              className="input"
              value={siteForm.heroTitle || ""}
              onChange={(e) => setSiteForm((s) => ({ ...s, heroTitle: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Hero Subtitle</label>
            <textarea
              className="textarea"
              value={siteForm.heroText || ""}
              onChange={(e) => setSiteForm((s) => ({ ...s, heroText: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Top Announcement Bar</label>
            <input
              className="input"
              value={siteForm.marqueeText || ""}
              onChange={(e) => setSiteForm((s) => ({ ...s, marqueeText: e.target.value }))}
            />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="field">
              <label>Referral Bonus (₹)</label>
              <input
                type="number"
                className="input"
                value={siteForm.referralReward || 0}
                onChange={(e) => setSiteForm((s) => ({ ...s, referralReward: Number(e.target.value) }))}
              />
            </div>
            <div className="field">
              <label>Support Email</label>
              <input
                className="input"
                value={siteForm.supportEmail || ""}
                onChange={(e) => setSiteForm((s) => ({ ...s, supportEmail: e.target.value }))}
              />
            </div>
          </div>
          <div className="field">
            <label>AI Assistant Name</label>
            <input
              className="input"
              value={botForm.name || ""}
              onChange={(e) => setBotForm((b) => ({ ...b, name: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>AI Assistant Welcome Message</label>
            <textarea
              className="textarea"
              value={botForm.intro || ""}
              onChange={(e) => setBotForm((b) => ({ ...b, intro: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full">
            Save All Settings
          </button>
        </form>
      )}
    </div>
  );
}
