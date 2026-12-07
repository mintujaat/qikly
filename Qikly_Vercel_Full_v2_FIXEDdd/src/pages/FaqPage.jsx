import React from "react";
import { useStore } from "../context/StoreContext";

export default function FaqPage() {
  const { settings } = useStore();
  const faqs = Array.isArray(settings?.faqs) ? settings.faqs : [];

  return (
    <div className="container page-wrap" style={{ maxWidth: 760 }}>
      <h1 className="page-title">Frequently Asked Questions</h1>
      <div className="form-stack" style={{ marginTop: 14 }}>
        {faqs.map((item, idx) => (
          <div key={idx} className="card card-pad">
            <strong style={{ display: "block", marginBottom: 6 }}>{item.q}</strong>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
