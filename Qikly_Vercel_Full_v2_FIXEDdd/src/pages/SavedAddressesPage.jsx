import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

const EMPTY_ADDR = { fullName: "", phone: "", pincode: "", line1: "", line2: "", city: "", state: "", addressType: "Home", isDefault: true };

export default function SavedAddressesPage() {
  const { me, showToast } = useStore();
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(EMPTY_ADDR);

  async function load() {
    if (!me) return;
    const d = await apiFetch("/api/addresses").catch(() => ({ addresses: [] }));
    setAddresses(d.addresses || []);
  }

  useEffect(() => {
    load();
  }, [me]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h2>Login to manage saved addresses</h2>
          <Link to="/login?next=/addresses" className="btn btn-primary">Login</Link>
        </div>
      </div>
    );
  }

  async function saveAddress(e) {
    e.preventDefault();
    try {
      await apiFetch("/api/addresses", { method: "POST", body: JSON.stringify(form) });
      setForm(EMPTY_ADDR);
      showToast("Address saved!");
      load();
    } catch (err) {
      showToast(err.message);
    }
  }

  async function removeAddress(id) {
    await apiFetch(`/api/addresses/${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast("Address removed.");
    load();
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">Saved Addresses</h1>
      <div className="pdp-grid" style={{ marginTop: 14 }}>
        <div className="form-stack">
          {!addresses.length ? (
            <div className="card card-pad muted">No addresses saved yet.</div>
          ) : (
            addresses.map((a) => (
              <div key={a.id} className="card card-pad">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <MapPin size={15} style={{ color: "var(--accent)" }} /> {a.fullName} ({a.addressType})
                  </strong>
                  {a.isDefault && <span className="status-pill status-confirmed">Default</span>}
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                  {a.line1}, {a.city}, {a.state} - {a.pincode} • {a.phone}
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(a)}>Edit</button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => removeAddress(a.id)}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={saveAddress} className="card card-pad form-stack">
          <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
            <Plus size={17} /> {form.id ? "Edit Address" : "Add New Address"}
          </h3>
          <input className="input" placeholder="Full Name" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} required />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <input className="input" placeholder="10-digit Mobile" maxLength={10} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} required />
            <input className="input" placeholder="6-digit Pincode" maxLength={6} value={form.pincode} onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))} required />
          </div>
          <input className="input" placeholder="House No, Building, Street" value={form.line1} onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))} required />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <input className="input" placeholder="City" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} required />
            <input className="input" placeholder="State" value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} required />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={!!form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} />
            Set as default address
          </label>
          <button type="submit" className="btn btn-primary btn-full">Save Address</button>
        </form>
      </div>
    </div>
  );
}
