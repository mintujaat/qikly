import React, { useState } from "react";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function ContactUsPage() {
  const { settings, showToast } = useStore();
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setSending(true);
    try {
      const r = await apiFetch("/api/contact", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
      showToast(r.message);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">Contact Us</h1>
      <div className="pdp-grid" style={{ marginTop: 14 }}>
        <div className="card card-pad form-stack">
          <h3 style={{ margin: 0 }}>Get in Touch</h3>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Mail size={18} style={{ color: "var(--accent)" }} />
            <span>{settings?.supportEmail || "support@qikly.shop"}</span>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Phone size={18} style={{ color: "var(--accent)" }} />
            <span>{settings?.supportPhone || "+91 98765 43210"}</span>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <MapPin size={18} style={{ color: "var(--accent)" }} />
            <span>{settings?.storeAddress || "Gurugram, Haryana, India"}</span>
          </div>
        </div>

        <form onSubmit={submit} className="card card-pad form-stack">
          <h3 style={{ margin: 0 }}>Send a Message</h3>
          <input className="input" placeholder="Your Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          <input type="email" className="input" placeholder="Email Address" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
          <input className="input" placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          <input className="input" placeholder="Subject" value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
          <textarea className="textarea" placeholder="How can we help?" value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} required />
          <button type="submit" className="btn btn-primary" disabled={sending}>
            <Send size={15} /> {sending ? "Sending…" : "Send Message"}
          </button>
        </form>
      </div>
    </div>
  );
}
