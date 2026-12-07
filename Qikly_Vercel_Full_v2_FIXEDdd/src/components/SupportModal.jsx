import React, { useEffect, useRef, useState } from "react";
import { Send, Sparkles, X } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { apiFetch } from "../lib/api";

export default function SupportModal() {
  const { chatOpen, setChatOpen, chatbot } = useStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const logRef = useRef(null);

  useEffect(() => {
    if (chatOpen && messages.length === 0) {
      setMessages([
        {
          role: "model",
          text:
            chatbot?.intro ||
            "Namaste! 🪔 Main Qikly Diwali Assistant hoon. Products, orders ya wallet ke baare mein pooch sakte ho.",
        },
      ]);
    }
  }, [chatOpen, chatbot, messages.length]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, sending]);

  if (!chatOpen) return null;

  async function onSubmit(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    const nextHistory = [...messages, { role: "user", text }];
    setMessages(nextHistory);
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
    <div
      className="drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setChatOpen(false);
      }}
    >
      <aside className="drawer-sheet" role="dialog" aria-label="AI Support">
        <div className="drawer-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="brand-mark" style={{ width: 34, height: 34 }}>
              <Sparkles size={17} />
            </div>
            <div>
              <strong style={{ fontSize: 14.5 }}>{chatbot?.name || "Qikly Support"}</strong>
              <div className="muted" style={{ fontSize: 11.5 }}>
                Gemini AI Shopping Assistant
              </div>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={() => setChatOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body" ref={logRef} style={{ minHeight: 280 }}>
          {messages.map((m, i) => (
            <div
              key={i}
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "84%",
                padding: "10px 13px",
                borderRadius: 14,
                fontSize: 13.5,
                background:
                  m.role === "user"
                    ? "linear-gradient(135deg, var(--primary), var(--primary-2))"
                    : "var(--surface)",
                color: m.role === "user" ? "#fff" : "var(--text)",
                border: m.role === "user" ? "none" : "1px solid var(--border-subtle)",
                whiteSpace: "pre-wrap",
              }}
            >
              {m.text}
            </div>
          ))}
          {sending && (
            <div className="muted" style={{ fontSize: 12.5, padding: "4px 8px" }}>
              Typing…
            </div>
          )}
        </div>

        <form
          onSubmit={onSubmit}
          className="drawer-foot"
          style={{ display: "flex", gap: 8, alignItems: "center" }}
        >
          <input
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about Diwali deals, orders…"
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary" disabled={sending} style={{ padding: "11px 14px" }}>
            <Send size={16} />
          </button>
        </form>
      </aside>
    </div>
  );
}
