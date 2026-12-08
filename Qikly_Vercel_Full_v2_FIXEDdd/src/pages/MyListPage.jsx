import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark } from "lucide-react";
import { useOtt } from "../context/OttContext";
import TitleCard from "../components/TitleCard";

export default function MyListPage() {
  const { myList } = useOtt();
  const [filter, setFilter] = useState("all");

  const filtered = myList.filter((item) => filter === "all" || item.type === filter);

  return (
    <div className="container" style={{ paddingTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontFamily: "Outfit, sans-serif" }}>My List ({myList.length})</h1>
        <div style={{ display: "flex", gap: 6 }}>
          {[["all", "All"], ["movie", "Movies"], ["series", "Series"]].map(([k, l]) => (
            <button key={k} type="button" className={`cat-chip ${filter === k ? "active" : ""}`} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
      </div>

      {!filtered.length ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 42 }}>
          <Bookmark size={42} style={{ margin: "0 auto 10px", color: "var(--primary)" }} />
          <h3 style={{ margin: "0 0 6px" }}>Your List is Empty</h3>
          <p className="muted" style={{ margin: "0 0 16px" }}>Tap + on any movie or series to save it on this device.</p>
          <Link to="/" className="btn btn-primary">Browse Catalog</Link>
        </div>
      ) : (
        <div className="ott-grid">
          {filtered.map((item) => <TitleCard key={`${item.type}-${item.id}`} item={item} type={item.type} />)}
        </div>
      )}
    </div>
  );
}
