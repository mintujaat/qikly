import React, { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function SupportPage() {
  const { chatbot, settings } = useStore();
  const [messages, setMessages] = useState([
    {
      role: "model",
      text:
        chatbot?.intro ||
        "Namaste! 🪔 Main Qikly Diwali Assistant hoon. Products, orders, delivery ya wallet ke baare mein kuch bhi pooch sakte ho.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text }]);
    setSending(true);
    try {
      const res = await apiFetch("/api/chatbot", {
        method: "POST",
        body: JSON.stringify({ message: text, history: messages.slice(-6) }),
      });
      setMessages((prev) => [...prev, { role: "model", text: res.answer || "Jawab nahi mil saka." }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "model", text: err.message }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="container page-wrap" style={{ maxWidth: 680 }}>
      <h1 className="page-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Sparkles size={22} style={{ color: "var(--accent)" }} /> {chatbot?.name || "AI Support"}
      </h1>
      <p className="muted" style={{ margin: "0 0 14px", fontSize: 13 }}>
        Instant help for Diwali deals, wallet top-ups & orders.
        {settings?.supportEmail ? ` Email: ${settings.supportEmail}` : ""}
      </p>

      <div className="card" style={{ display: "flex", flexDirection: "column", height: "64dvh", overflow: "hidden" }}>
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {messages.map((m, idx) => (
            <div
              key={idx}
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "85%",
                padding: "10px 14px",
                borderRadius: 14,
                fontSize: 14,
                background:
                  m.role === "user"
                    ? "linear-gradient(135deg, var(--primary), var(--primary-2))"
                    : "var(--surface-2)",
                color: m.role === "user" ? "#fff" : "var(--text)",
                whiteSpace: "pre-wrap",
              }}
            >
              {m.text}
            </div>
          ))}
          {sending && <div className="muted" style={{ fontSize: 12.5 }}>Typing…</div>}
        </div>

        <form
          onSubmit={onSubmit}
          style={{
            display: "flex",
            gap: 8,
            padding: 12,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <input
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message…"
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary" disabled={sending}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
