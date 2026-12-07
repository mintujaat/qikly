import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { apiFetch, formatDate, formatMoney } from "../lib/api";

export default function TransactionsPage() {
  const { me } = useStore();
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!me) {
      setLoading(false);
      return;
    }
    apiFetch("/api/user/transactions")
      .then((d) => setRows(d.transactions || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [me]);

  const filtered = useMemo(() => {
    if (filter === "all") return rows;
    return rows.filter((t) => t.type === filter);
  }, [rows, filter]);

  if (!me) {
    return (
      <div className="container page-wrap">
        <div className="card card-pad" style={{ textAlign: "center", padding: 32 }}>
          <h2 style={{ margin: "0 0 8px" }}>Login to view transactions</h2>
          <Link to="/auth?next=/transactions" className="btn btn-primary">
            Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-wrap">
      <h1 className="page-title">Transactions</h1>
      <div className="chip-scroll" style={{ marginBottom: 12 }}>
        {[
          ["all", "All"],
          ["deposit", "Deposits"],
          ["investment", "Orders"],
          ["withdrawal", "Withdrawals"],
          ["referral_bonus", "Bonuses"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`cat-chip ${filter === key ? "active" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card card-pad muted">Loading transactions…</div>
      ) : !filtered.length ? (
        <div className="card card-pad muted" style={{ textAlign: "center", padding: 28 }}>
          No transactions found.
        </div>
      ) : (
        <div className="form-stack">
          {filtered.map((tx) => {
            const positive = Number(tx.amount || 0) >= 0;
            return (
              <div
                key={tx.id}
                className="card card-pad"
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: 14, display: "block" }}>{tx.title || tx.type}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {tx.description || "—"}
                  </div>
                  <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>
                    {formatDate(tx.createdAt)}
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 15,
                      color: positive ? "var(--success)" : "var(--text)",
                    }}
                  >
                    {positive ? "+" : "-"}
                    {formatMoney(Math.abs(Number(tx.amount || 0)))}
                  </div>
                  <span className={`status-pill status-${tx.status || "completed"}`} style={{ marginTop: 4 }}>
                    {tx.status || "completed"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
