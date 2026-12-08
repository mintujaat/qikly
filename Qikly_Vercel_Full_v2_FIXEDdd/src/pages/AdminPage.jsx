import React, { useEffect, useState } from "react";
import { Copy, Edit3, LogOut, RefreshCw, Shield, Trash2, Upload } from "lucide-react";
import { apiFetch, FALLBACK_POSTER, fileToDataUrl, formatDate, formatMoney } from "../lib/api";

const EMPTY_MOVIE = {
  id: "",
  title: "",
  category: "Featured",
  trendingRank: "0",
  duration: "",
  releaseYear: "2026",
  posterUrl: "",
  videoKey: "",
  videoUrl: "",
  description: "",
  active: true,
  notifyGroup: true,
};

export default function AdminPage({ showToast }) {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState("movies");
  const [data, setData] = useState(null);

  const [mov, setMov] = useState(EMPTY_MOVIE);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const [genDays, setGenDays] = useState("1");
  const [genCount, setGenCount] = useState("1");
  const [planForm, setPlanForm] = useState({ id: "", title: "", validDays: "1", price: "29", badge: "", description: "" });
  const [catName, setCatName] = useState("");
  const [bcMsg, setBcMsg] = useState("");

  async function loadAdmin() {
    try {
      const d = await apiFetch("/api/admin/data");
      setData(d);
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

  // Direct Browser-to-R2 Upload (supports 1.5 GB - 5 GB movie files without hitting Vercel 4.5MB limit!)
  async function handleVideoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    setUploadPct(0);
    try {
      const presign = await apiFetch("/api/admin/r2-presign-upload", {
        method: "POST",
        body: JSON.stringify({ fileName: file.name, contentType: file.type || "video/mp4" }),
      });

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", presign.uploadUrl, true);
        xhr.setRequestHeader("Content-Type", presign.contentType);
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) setUploadPct(Math.round((evt.loaded / evt.total) * 100));
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`R2 upload failed (${xhr.status}). Check R2 CORS policy.`));
        };
        xhr.onerror = () => reject(new Error("Network/CORS error uploading directly to R2."));
        xhr.send(file);
      });

      setMov((m) => ({ ...m, videoKey: presign.key }));
      showToast("Movie uploaded directly to Private R2!");
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handlePosterUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      const r = await apiFetch("/api/admin/upload-poster", {
        method: "POST",
        body: JSON.stringify({ image: dataUrl }),
      });
      setMov((m) => ({ ...m, posterUrl: r.posterUrl }));
      showToast("Poster uploaded to R2!");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveMovie(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/movie", {
        method: "POST",
        body: JSON.stringify({ ...mov, trendingRank: Number(mov.trendingRank || 0) }),
      });
      setMov(EMPTY_MOVIE);
      setUploadPct(0);
      showToast("Movie saved!");
      loadAdmin();
    } catch (err) {
      showToast(err.message);
    }
  }

  if (checking) return <div className="container" style={{ padding: 24 }}>Checking admin…</div>;

  if (!authed) {
    return (
      <div className="gate-wrap">
        <div className="gate-center">
          <div className="gate-card">
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <Shield size={22} style={{ color: "var(--primary)" }} />
              <h1 style={{ margin: 0, fontSize: 21 }}>VEXION Admin</h1>
            </div>
            <form onSubmit={login} className="form-stack">
              <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin Password" required />
              <button type="submit" className="btn btn-primary btn-full">Unlock Admin</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "16px 14px 48px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontFamily: "Outfit, sans-serif" }}>VEXION Admin</h1>
          <div className="muted" style={{ fontSize: 12 }}>
            R2 {data?.r2?.configured ? `✅ ${data.r2.bucket}` : "⚠️"} • Telegram {data?.telegram?.botConfigured ? "✅" : "⚠️"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadAdmin}><RefreshCw size={15} /></button>
          <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/logout", { method: "POST", body: "{}" }); setAuthed(false); }}>
            <LogOut size={15} />
          </button>
        </div>
      </div>

      {data?.stats && (
        <div className="kpi-grid" style={{ marginBottom: 14 }}>
          <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Movies</div><strong style={{ fontSize: 20 }}>{data.stats.totalMovies}</strong></div>
          <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Active Codes</div><strong style={{ fontSize: 20, color: "var(--success)" }}>{data.stats.activeCodes}</strong></div>
          <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Used Codes</div><strong style={{ fontSize: 20 }}>{data.stats.usedCodes}</strong></div>
          <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Pass Sales</div><strong style={{ fontSize: 20, color: "var(--primary)" }}>{formatMoney(data.stats.totalSales)}</strong></div>
        </div>
      )}

      <div className="chip-scroll" style={{ marginBottom: 14 }}>
        {[
          ["movies", "Movies & R2 Upload"],
          ["codes", "Access Codes"],
          ["plans", "Pass Pricing"],
          ["categories", "Categories"],
          ["telegram", "Telegram Bot"],
        ].map(([k, l]) => (
          <button key={k} type="button" className={`cat-chip ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>

      {/* MOVIES & DIRECT R2 UPLOAD */}
      {tab === "movies" && data && (
        <div className="form-stack">
          <form onSubmit={saveMovie} className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>{mov.id ? "Edit Movie" : "Upload New Movie (Private R2)"}</h3>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <label className="btn btn-primary btn-sm" style={{ cursor: "pointer" }}>
                <Upload size={14} /> {uploadingVideo ? `Uploading ${uploadPct}%…` : "Select Movie File (MP4)"}
                <input type="file" accept="video/*" hidden onChange={handleVideoUpload} disabled={uploadingVideo} />
              </label>
              <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                <Upload size={14} /> Upload Poster
                <input type="file" accept="image/*" hidden onChange={handlePosterUpload} />
              </label>
            </div>
            {mov.videoKey && <div style={{ fontSize: 12, color: "var(--success)" }}>R2 Private Key: {mov.videoKey}</div>}
            <input className="input" placeholder="Or external MP4 URL (if not uploaded to R2)" value={mov.videoUrl} onChange={(e) => setMov((m) => ({ ...m, videoUrl: e.target.value }))} />
            <input className="input" placeholder="Poster Image URL" value={mov.posterUrl} onChange={(e) => setMov((m) => ({ ...m, posterUrl: e.target.value }))} />
            <input className="input" placeholder="Movie Title" value={mov.title} onChange={(e) => setMov((m) => ({ ...m, title: e.target.value }))} required />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <select className="select" value={mov.category} onChange={(e) => setMov((m) => ({ ...m, category: e.target.value }))}>
                {(data.categories || []).map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
              <input type="number" className="input" placeholder="Trending Rank (0=none)" value={mov.trendingRank} onChange={(e) => setMov((m) => ({ ...m, trendingRank: e.target.value }))} />
              <input className="input" placeholder="Duration (e.g. 1h 45m)" value={mov.duration} onChange={(e) => setMov((m) => ({ ...m, duration: e.target.value }))} />
            </div>
            <textarea className="textarea" placeholder="Description" value={mov.description} onChange={(e) => setMov((m) => ({ ...m, description: e.target.value }))} />
            <button type="submit" className="btn btn-primary">{mov.id ? "Update Movie" : "Publish Movie"}</button>
          </form>

          {(data.movies || []).map((m) => (
            <div key={m.id} className="card card-pad" style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <img src={m.poster_url || FALLBACK_POSTER} alt="" style={{ width: 70, height: 48, borderRadius: 8, objectFit: "cover" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{m.title}</strong>
                <div className="muted" style={{ fontSize: 12 }}>{m.category} • {m.views || 0} views</div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMov({ ...EMPTY_MOVIE, ...m, posterUrl: m.poster_url || "", videoKey: m.video_key || "", videoUrl: m.video_url || "", trendingRank: String(m.trending_rank || 0) })}><Edit3 size={13} /></button>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-movie", { method: "POST", body: JSON.stringify({ id: m.id }) }); loadAdmin(); }}><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
      )}

      {/* ACCESS CODES */}
      {tab === "codes" && data && (
        <div className="form-stack">
          <div className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Generate Access Codes</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div className="field"><label>Valid Days</label><input type="number" className="input" min="1" value={genDays} onChange={(e) => setGenDays(e.target.value)} /></div>
              <div className="field"><label>How Many Codes</label><input type="number" className="input" min="1" max="25" value={genCount} onChange={(e) => setGenCount(e.target.value)} /></div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                const r = await apiFetch("/api/admin/code/generate", { method: "POST", body: JSON.stringify({ validDays: genDays, count: genCount }) });
                showToast(`Generated: ${r.codes.join(", ")}`);
                loadAdmin();
              }}
            >
              Generate Codes
            </button>
          </div>
          {(data.codes || []).map((c) => (
            <div key={c.code} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <strong style={{ letterSpacing: "0.1em" }}>{c.code}</strong>
                <div className="muted" style={{ fontSize: 12 }}>
                  {c.valid_days}d • {c.status} • {c.source} {c.expires_at ? `• Exp: ${formatDate(c.expires_at)}` : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(c.code); showToast("Copied!"); }}><Copy size={13} /></button>
                <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/code/delete", { method: "POST", body: JSON.stringify({ code: c.code }) }); loadAdmin(); }}><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PASS PRICING PLANS */}
      {tab === "plans" && data && (
        <div className="form-stack">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch("/api/admin/plan", { method: "POST", body: JSON.stringify(planForm) });
              setPlanForm({ id: "", title: "", validDays: "1", price: "29", badge: "", description: "" });
              showToast("Pass plan saved!");
              loadAdmin();
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>Edit / Add Pass Plan (for /get-code)</h3>
            <input className="input" placeholder="Plan Title (e.g. 7 Days Weekly Pass)" value={planForm.title} onChange={(e) => setPlanForm((p) => ({ ...p, title: e.target.value }))} required />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input type="number" className="input" placeholder="Days" value={planForm.validDays} onChange={(e) => setPlanForm((p) => ({ ...p, validDays: e.target.value }))} required />
              <input type="number" className="input" placeholder="Price (₹)" value={planForm.price} onChange={(e) => setPlanForm((p) => ({ ...p, price: e.target.value }))} required />
              <input className="input" placeholder="Badge (POPULAR)" value={planForm.badge} onChange={(e) => setPlanForm((p) => ({ ...p, badge: e.target.value }))} />
            </div>
            <input className="input" placeholder="Description" value={planForm.description} onChange={(e) => setPlanForm((p) => ({ ...p, description: e.target.value }))} />
            <button type="submit" className="btn btn-primary">Save Pass Plan</button>
          </form>
          {(data.plans || []).map((p) => (
            <div key={p.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{p.title}</strong> — {formatMoney(p.price)} ({p.validDays}d)</div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlanForm({ ...p, validDays: String(p.validDays), price: String(p.price) })}>Edit</button>
                <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-plan", { method: "POST", body: JSON.stringify({ id: p.id }) }); loadAdmin(); }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CATEGORIES */}
      {tab === "categories" && data && (
        <div className="form-stack">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch("/api/admin/category", { method: "POST", body: JSON.stringify({ name: catName }) });
              setCatName("");
              loadAdmin();
            }}
            className="card card-pad"
            style={{ display: "flex", gap: 8 }}
          >
            <input className="input" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="New Category Name" required />
            <button type="submit" className="btn btn-primary">Add</button>
          </form>
          {(data.categories || []).map((c) => (
            <div key={c.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>{c.name}</strong>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-category", { method: "POST", body: JSON.stringify({ id: c.id }) }); loadAdmin(); }}>Delete</button>
            </div>
          ))}
        </div>
      )}

      {/* TELEGRAM */}
      {tab === "telegram" && data && (
        <div className="form-stack">
          <div className="card card-pad" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={async () => { const r = await apiFetch("/api/admin/telegram/setup", { method: "POST", body: JSON.stringify({ webhookUrl: `${window.location.origin}/api/telegram/webhook` }) }); showToast(`Webhook set: ${r.webhookUrl}`); }}>Register Webhook</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await apiFetch("/api/admin/telegram/test", { method: "POST", body: "{}" }); showToast("Test sent!"); }}>Send Test Alert</button>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch("/api/admin/telegram/broadcast", { method: "POST", body: JSON.stringify({ message: bcMsg }) });
              setBcMsg("");
              showToast("Broadcast sent!");
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>Broadcast to Telegram Group</h3>
            <textarea className="textarea" value={bcMsg} onChange={(e) => setBcMsg(e.target.value)} placeholder="New movie dropped on VEXION…" required />
            <button type="submit" className="btn btn-primary">Send Broadcast</button>
          </form>
        </div>
      )}
    </div>
  );
}
