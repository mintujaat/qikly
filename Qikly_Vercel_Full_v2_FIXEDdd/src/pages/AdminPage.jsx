import React, { useEffect, useState } from "react";
import { Ban, Copy, LogOut, RefreshCw, Shield, Trash2, Upload } from "lucide-react";
import { useOtt } from "../context/OttContext";
import { apiFetch, FALLBACK_POSTER, fileToDataUrl, formatDate, formatMoney, getDeviceId } from "../lib/api";

const FAIL_KEY = "vx_admin_fail_count";
const BAN_KEY = "vx_admin_banned";

const EMPTY_MOVIE = {
  id: "", title: "", description: "", releaseYear: "2026", duration: "",
  genresText: "Drama, Thriller", language: "Hindi", ageRating: "U/A 13+",
  videoQuality: "1080p Full HD", director: "", posterUrl: "", trailerUrl: "",
  videoKey: "", videoUrl: "", hlsUrl: "", trendingRank: "0",
  isFeatured: true, isTrending: true, isOriginal: true, isKids: false, notifyGroup: true,
};

export default function AdminPage() {
  const { showToast, refreshOtt } = useOtt();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [banned, setBanned] = useState(() => !!localStorage.getItem(BAN_KEY));
  const [failCount, setFailCount] = useState(() => Number(localStorage.getItem(FAIL_KEY) || 0));

  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [mov, setMov] = useState(EMPTY_MOVIE);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploading, setUploading] = useState(false);

  const [serForm, setSerForm] = useState({ id: "", title: "", description: "", posterUrl: "", genresText: "Crime, Thriller" });
  const [epForm, setEpForm] = useState({ seriesId: "", seasonNumber: "1", episodeNumber: "1", title: "", duration: "42m", videoKey: "", videoUrl: "", hlsUrl: "", introStart: "0", introEnd: "45" });
  const [genDays, setGenDays] = useState("1");
  const [planForm, setPlanForm] = useState({ id: "", title: "", validDays: "1", price: "29", badge: "", description: "" });
  const [annForm, setAnnForm] = useState({ title: "", message: "" });
  const [siteForm, setSiteForm] = useState({});
  const [bcMsg, setBcMsg] = useState("");

  async function loadAdmin() {
    try {
      const d = await apiFetch("/api/admin/data");
      setData(d);
      setSiteForm(d.settings || {});
      if (d.series?.length && !epForm.seriesId) setEpForm((e) => ({ ...e, seriesId: d.series[0].id }));
    } catch (err) {
      showToast(err.message);
    }
  }

  useEffect(() => {
    if (banned) {
      setChecking(false);
      return;
    }
    apiFetch("/api/admin/me")
      .then((r) => {
        if (r.authenticated) {
          setAuthed(true);
          loadAdmin();
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [banned]);

  async function handleLogin(e) {
    e.preventDefault();
    if (banned) return;
    try {
      await apiFetch("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) });
      localStorage.removeItem(FAIL_KEY);
      setFailCount(0);
      setAuthed(true);
      setPassword("");
      loadAdmin();
    } catch {
      const nextFails = failCount + 1;
      setFailCount(nextFails);
      localStorage.setItem(FAIL_KEY, String(nextFails));
      if (nextFails >= 2) {
        localStorage.setItem(BAN_KEY, JSON.stringify({ banned: true, deviceId: getDeviceId(), at: Date.now() }));
        setBanned(true);
        showToast("Admin access permanently blocked on this device.");
      } else {
        showToast(`Wrong password! 1 attempt remaining before device ban.`);
      }
    }
  }

  async function uploadVideoToR2(file, onKey) {
    setUploading(true);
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
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`R2 upload failed (${xhr.status})`)));
        xhr.onerror = () => reject(new Error("R2 upload CORS/network error"));
        xhr.send(file);
      });
      onKey(presign.key);
      showToast("Uploaded directly to Private R2!");
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
    }
  }

  if (banned) {
    return (
      <div className="container" style={{ maxWidth: 440, paddingTop: 48 }}>
        <div className="card card-pad" style={{ textAlign: "center", padding: 32, border: "1px solid var(--primary)" }}>
          <Ban size={48} style={{ margin: "0 auto 12px", color: "var(--primary)" }} />
          <h1 style={{ margin: "0 0 8px", fontSize: 22 }}>Access Blocked</h1>
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            This device has been blocked from accessing the Admin Panel after 2 failed password attempts.
          </p>
        </div>
      </div>
    );
  }

  if (checking) return <div className="container" style={{ padding: 24 }}>Checking admin…</div>;

  if (!authed) {
    return (
      <div className="container" style={{ maxWidth: 420, paddingTop: 40 }}>
        <div className="card card-pad">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <Shield size={22} style={{ color: "var(--primary)" }} />
            <h1 style={{ margin: 0, fontSize: 21, fontFamily: "Outfit, sans-serif" }}>Admin Login</h1>
          </div>
          <p className="muted" style={{ fontSize: 12.5, margin: "0 0 14px" }}>
            Security notice: 2 failed attempts will permanently lock this device.
          </p>
          <form onSubmit={handleLogin} className="form-stack">
            <input type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin Password" required />
            <button type="submit" className="btn btn-primary btn-full">Unlock Admin Panel</button>
          </form>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};

  return (
    <div className="container" style={{ paddingTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontFamily: "Outfit, sans-serif" }}>VEXION OTT Admin</h1>
          <div className="muted" style={{ fontSize: 12 }}>R2 {data?.r2?.configured ? "✅" : "⚠️"} • Telegram {data?.telegram?.botConfigured ? "✅" : "⚠️"}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadAdmin}><RefreshCw size={14} /></button>
          <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/logout", { method: "POST", body: "{}" }); setAuthed(false); }}><LogOut size={14} /></button>
        </div>
      </div>

      <div className="chip-scroll" style={{ marginBottom: 14 }}>
        {[
          ["overview", "Overview"],
          ["movies", "Movies"],
          ["series", "Series & Episodes"],
          ["codes", "Codes & Plans"],
          ["announcements", "Announcements"],
          ["settings", "Settings"],
          ["telegram", "Telegram Bot"],
        ].map(([k, l]) => (
          <button key={k} type="button" className={`cat-chip ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === "overview" && data && (
        <div className="form-stack">
          <div className="kpi-grid">
            <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Movies</div><strong style={{ fontSize: 22 }}>{stats.totalMovies}</strong></div>
            <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Series / Eps</div><strong style={{ fontSize: 22 }}>{stats.totalSeries} / {stats.totalEpisodes}</strong></div>
            <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Total Views</div><strong style={{ fontSize: 22, color: "var(--primary)" }}>{stats.totalViews}</strong></div>
            <div className="kpi-card"><div className="muted" style={{ fontSize: 11.5 }}>Active Codes</div><strong style={{ fontSize: 22, color: "var(--success)" }}>{stats.activeCodes}</strong></div>
          </div>
          <div className="card card-pad">
            <h3 style={{ margin: "0 0 8px" }}>Recent Admin Activity</h3>
            {(data.logs || []).slice(0, 10).map((l) => (
              <div key={l.id} style={{ fontSize: 12.5, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <strong>{l.action}</strong> • {l.target} <span className="muted">({formatDate(l.created_at)})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "movies" && data && (
        <div className="form-stack">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/api/admin/movie", {
                  method: "POST",
                  body: JSON.stringify({ ...mov, genres: mov.genresText.split(",").map((x) => x.trim()).filter(Boolean) }),
                });
                setMov(EMPTY_MOVIE);
                showToast("Movie saved!");
                await loadAdmin();
                await refreshOtt();
              } catch (err) {
                showToast(err.message);
              }
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>{mov.id ? "Edit Movie" : "Add Movie (R2 / HLS)"}</h3>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <label className="btn btn-primary btn-sm" style={{ cursor: "pointer" }}>
                <Upload size={14} /> {uploading ? `Uploading ${uploadPct}%…` : "Upload Video to R2"}
                <input type="file" accept="video/*" hidden onChange={(e) => e.target.files?.[0] && uploadVideoToR2(e.target.files[0], (key) => setMov((m) => ({ ...m, videoKey: key })))} />
              </label>
              <label className="btn btn-ghost btn-sm" style={{ cursor: "pointer" }}>
                <Upload size={14} /> Upload Poster to R2
                <input type="file" accept="image/*" hidden onChange={async (e) => { if (e.target.files?.[0]) { const r = await apiFetch("/api/admin/upload-poster", { method: "POST", body: JSON.stringify({ image: await fileToDataUrl(e.target.files[0]) }) }); setMov((m) => ({ ...m, posterUrl: r.posterUrl })); showToast("Poster uploaded!"); } }} />
              </label>
            </div>
            {mov.videoKey && <div style={{ fontSize: 12, color: "var(--success)" }}>R2 Video Key: {mov.videoKey}</div>}
            <input className="input" placeholder="Movie Title" value={mov.title} onChange={(e) => setMov((m) => ({ ...m, title: e.target.value }))} required />
            <input className="input" placeholder="HLS .m3u8 URL (recommended for adaptive bitrate)" value={mov.hlsUrl} onChange={(e) => setMov((m) => ({ ...m, hlsUrl: e.target.value }))} />
            <input className="input" placeholder="Or MP4 URL / Trailer URL" value={mov.videoUrl} onChange={(e) => setMov((m) => ({ ...m, videoUrl: e.target.value }))} />
            <input className="input" placeholder="Poster URL" value={mov.posterUrl} onChange={(e) => setMov((m) => ({ ...m, posterUrl: e.target.value }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input className="input" placeholder="Genres (Action, Drama)" value={mov.genresText} onChange={(e) => setMov((m) => ({ ...m, genresText: e.target.value }))} />
              <input className="input" placeholder="Duration (2h 10m)" value={mov.duration} onChange={(e) => setMov((m) => ({ ...m, duration: e.target.value }))} />
              <input type="number" className="input" placeholder="Top 10 Rank" value={mov.trendingRank} onChange={(e) => setMov((m) => ({ ...m, trendingRank: e.target.value }))} />
            </div>
            <textarea className="textarea" placeholder="Description" value={mov.description} onChange={(e) => setMov((m) => ({ ...m, description: e.target.value }))} />
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13 }}>
              <label><input type="checkbox" checked={mov.isFeatured} onChange={(e) => setMov((m) => ({ ...m, isFeatured: e.target.checked }))} /> Featured Hero</label>
              <label><input type="checkbox" checked={mov.isTrending} onChange={(e) => setMov((m) => ({ ...m, isTrending: e.target.checked }))} /> Trending</label>
              <label><input type="checkbox" checked={mov.isKids} onChange={(e) => setMov((m) => ({ ...m, isKids: e.target.checked }))} /> Kids Safe</label>
            </div>
            <button type="submit" className="btn btn-primary">Save Movie</button>
          </form>

          {(data.movies || []).map((m) => (
            <div key={m.id} className="card card-pad" style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <img src={m.poster_url || FALLBACK_POSTER} alt="" style={{ width: 54, height: 76, borderRadius: 8, objectFit: "cover" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{m.title}</strong>
                <div className="muted" style={{ fontSize: 12 }}>
                  {m.views || 0} views • {m.video_key ? "R2 Video ✅" : m.hls_url || m.video_url ? "URL ✅" : "No Video ⚠️"}
                </div>
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/delete-movie", { method: "POST", body: JSON.stringify({ id: m.id }) }); loadAdmin(); refreshOtt(); }}><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}

      {tab === "series" && data && (
        <div className="form-stack">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch("/api/admin/series", { method: "POST", body: JSON.stringify({ ...serForm, genres: serForm.genresText.split(",").map((x) => x.trim()) }) });
              setSerForm({ id: "", title: "", description: "", posterUrl: "", genresText: "Crime, Thriller" });
              showToast("Series saved!");
              loadAdmin();
              refreshOtt();
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>Add Web Series</h3>
            <input className="input" placeholder="Series Title" value={serForm.title} onChange={(e) => setSerForm((s) => ({ ...s, title: e.target.value }))} required />
            <input className="input" placeholder="Poster URL" value={serForm.posterUrl} onChange={(e) => setSerForm((s) => ({ ...s, posterUrl: e.target.value }))} />
            <textarea className="textarea" placeholder="Description" value={serForm.description} onChange={(e) => setSerForm((s) => ({ ...s, description: e.target.value }))} />
            <button type="submit" className="btn btn-primary">Save Series</button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch("/api/admin/episode", { method: "POST", body: JSON.stringify(epForm) });
              setEpForm((ep) => ({ ...ep, title: "", videoKey: "", videoUrl: "", hlsUrl: "" }));
              showToast("Episode added!");
              loadAdmin();
              refreshOtt();
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>Add Episode</h3>
            <select className="select" value={epForm.seriesId} onChange={(e) => setEpForm((ep) => ({ ...ep, seriesId: e.target.value }))} required>
              <option value="">Select Series</option>
              {(data.series || []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <input type="number" className="input" placeholder="Season" value={epForm.seasonNumber} onChange={(e) => setEpForm((ep) => ({ ...ep, seasonNumber: e.target.value }))} />
              <input type="number" className="input" placeholder="Episode #" value={epForm.episodeNumber} onChange={(e) => setEpForm((ep) => ({ ...ep, episodeNumber: e.target.value }))} />
              <input className="input" placeholder="Duration (42m)" value={epForm.duration} onChange={(e) => setEpForm((ep) => ({ ...ep, duration: e.target.value }))} />
            </div>
            <input className="input" placeholder="Episode Title" value={epForm.title} onChange={(e) => setEpForm((ep) => ({ ...ep, title: e.target.value }))} required />
            <input className="input" placeholder="HLS .m3u8 or MP4 URL" value={epForm.hlsUrl} onChange={(e) => setEpForm((ep) => ({ ...ep, hlsUrl: e.target.value }))} />
            <button type="submit" className="btn btn-primary">Save Episode</button>
          </form>
        </div>
      )}

      {tab === "codes" && data && (
        <div className="form-stack">
          <div className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Generate Access Code</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <input type="number" className="input" min="1" value={genDays} onChange={(e) => setGenDays(e.target.value)} placeholder="Valid Days" />
              <button type="button" className="btn btn-primary" onClick={async () => { const r = await apiFetch("/api/admin/code/generate", { method: "POST", body: JSON.stringify({ validDays: genDays }) }); showToast(`Generated: ${r.codes[0]}`); loadAdmin(); }}>Generate</button>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch("/api/admin/plan", { method: "POST", body: JSON.stringify(planForm) });
                setPlanForm({ id: "", title: "", validDays: "1", price: "29", badge: "", description: "" });
                showToast("Pass plan saved!");
                await loadAdmin();
                await refreshOtt();
              } catch (err) {
                showToast(err.message);
              }
            }}
            className="card card-pad form-stack"
          >
            <h3 style={{ margin: 0 }}>{planForm.id ? "Edit Pass Plan" : "Add Razorpay Pass Plan (/get-code)"}</h3>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8 }}>
              <input className="input" placeholder="Plan Title" value={planForm.title} onChange={(e) => setPlanForm((p) => ({ ...p, title: e.target.value }))} required />
              <input type="number" className="input" min="1" placeholder="Days" value={planForm.validDays} onChange={(e) => setPlanForm((p) => ({ ...p, validDays: e.target.value }))} required />
              <input type="number" className="input" min="1" placeholder="Price (₹)" value={planForm.price} onChange={(e) => setPlanForm((p) => ({ ...p, price: e.target.value }))} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 8 }}>
              <input className="input" placeholder="Badge (e.g. POPULAR)" value={planForm.badge} onChange={(e) => setPlanForm((p) => ({ ...p, badge: e.target.value }))} />
              <input className="input" placeholder="Description" value={planForm.description} onChange={(e) => setPlanForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" className="btn btn-primary btn-sm">Save Pass Plan</button>
              {planForm.id && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlanForm({ id: "", title: "", validDays: "1", price: "29", badge: "", description: "" })}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          <div className="card card-pad form-stack">
            <h3 style={{ margin: 0 }}>Active Pass Plans ({(data.plans || []).length})</h3>
            {(data.plans || []).map((pl) => (
              <div key={pl.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                <div style={{ minWidth: 0 }}>
                  <strong>{pl.title}</strong> {pl.badge && <span className="muted" style={{ fontSize: 11 }}>[{pl.badge}]</span>}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {formatMoney(pl.price)} • {pl.validDays} day(s) {pl.description ? `• ${pl.description}` : ""}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPlanForm({ id: pl.id, title: pl.title, validDays: String(pl.validDays), price: String(pl.price), badge: pl.badge || "", description: pl.description || "" })}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={async () => {
                      try {
                        await apiFetch("/api/admin/plan/delete", { method: "POST", body: JSON.stringify({ id: pl.id }) });
                        showToast("Plan deleted!");
                        await loadAdmin();
                        await refreshOtt();
                      } catch (err) {
                        showToast(err.message);
                      }
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {(data.codes || []).map((c) => (
            <div key={c.code} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{c.code}</strong> <span className="muted" style={{ fontSize: 12 }}>({c.valid_days}d • {c.status} • {c.source})</span></div>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(c.code); showToast("Copied!"); }}><Copy size={13} /></button>
                <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await apiFetch("/api/admin/code/delete", { method: "POST", body: JSON.stringify({ code: c.code }) }); loadAdmin(); }}><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "announcements" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch("/api/admin/announcement", { method: "POST", body: JSON.stringify(annForm) });
            setAnnForm({ title: "", message: "" });
            showToast("Announcement published!");
            loadAdmin();
            refreshOtt();
          }}
          className="card card-pad form-stack"
        >
          <h3 style={{ margin: 0 }}>Publish Platform Announcement</h3>
          <input className="input" placeholder="Title" value={annForm.title} onChange={(e) => setAnnForm((a) => ({ ...a, title: e.target.value }))} required />
          <textarea className="textarea" placeholder="Message" value={annForm.message} onChange={(e) => setAnnForm((a) => ({ ...a, message: e.target.value }))} required />
          <button type="submit" className="btn btn-primary">Publish</button>
        </form>
      )}

      {tab === "settings" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch("/api/admin/settings", { method: "POST", body: JSON.stringify(siteForm) });
            showToast("Settings saved!");
            refreshOtt();
          }}
          className="card card-pad form-stack"
        >
          <h3 style={{ margin: 0 }}>Platform Settings</h3>
          <input className="input" placeholder="Site Name" value={siteForm.siteName || ""} onChange={(e) => setSiteForm((s) => ({ ...s, siteName: e.target.value }))} />
          <div className="field">
            <label>Access Mode</label>
            <select className="select" value={siteForm.accessMode || "code"} onChange={(e) => setSiteForm((s) => ({ ...s, accessMode: e.target.value }))}>
              <option value="free">Free & Open (No Code Required)</option>
              <option value="code">Access Code / Razorpay Pass Required</option>
            </select>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={!!siteForm.maintenanceMode} onChange={(e) => setSiteForm((s) => ({ ...s, maintenanceMode: e.target.checked }))} />
            Maintenance Mode
          </label>
          <button type="submit" className="btn btn-primary">Save Settings</button>
        </form>
      )}

      {tab === "telegram" && (
        <div className="card card-pad form-stack">
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => { const r = await apiFetch("/api/admin/telegram/setup", { method: "POST", body: "{}" }); showToast(`Webhook set: ${r.webhookUrl}`); }}>Register Telegram Webhook</button>
          <textarea className="textarea" value={bcMsg} onChange={(e) => setBcMsg(e.target.value)} placeholder="Broadcast message to Telegram group…" />
          <button type="button" className="btn btn-ghost" onClick={async () => { await apiFetch("/api/admin/telegram/broadcast", { method: "POST", body: JSON.stringify({ message: bcMsg }) }); setBcMsg(""); showToast("Broadcast sent!"); }}>Send Broadcast</button>
        </div>
      )}
    </div>
  );
}
