import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Search, Trash2, X } from "lucide-react";
import { useOtt } from "../context/OttContext";
import TitleCard from "../components/TitleCard";

const POPULAR = ["Horizon", "Mumbai", "Action", "Sci-Fi", "Kids", "Hindi"];

export default function SearchPage() {
  const { movies, series, searchHistory, recordSearch, clearSearchHistory } = useOtt();
  const [q, setQ] = useState("");
  const [genreFilter, setGenreFilter] = useState("All");
  const [langFilter, setLangFilter] = useState("All");

  const combined = useMemo(
    () => [...movies.map((m) => ({ ...m, _type: "movie" })), ...series.map((s) => ({ ...s, _type: "series" }))],
    [movies, series]
  );

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    return combined.filter((item) => {
      const hay = `${item.title} ${item.description} ${(item.genres || []).join(" ")} ${item.language} ${(item.castMembers || []).join(" ")} ${item.director} ${item.releaseYear}`.toLowerCase();
      const matchText = !term || hay.includes(term);
      const matchGenre = genreFilter === "All" || (item.genres || []).includes(genreFilter);
      const matchLang = langFilter === "All" || item.language === langFilter;
      return matchText && matchGenre && matchLang;
    });
  }, [combined, q, genreFilter, langFilter]);

  return (
    <div className="container" style={{ paddingTop: 16 }}>
      <form
        onSubmit={(e) => { e.preventDefault(); recordSearch(q); }}
        style={{ display: "flex", gap: 8, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "4px 12px", marginBottom: 14 }}
      >
        <Search size={17} className="muted" style={{ alignSelf: "center" }} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search movies, series, actors, directors, genres, year…"
          style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", padding: "9px 0" }}
          autoFocus
        />
        {q && <button type="button" onClick={() => setQ("")} style={{ background: "none", border: "none", color: "var(--muted)" }}><X size={16} /></button>}
      </form>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <select className="select" style={{ width: "auto" }} value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
          <option value="All">All Genres</option>
          {["Action", "Comedy", "Crime", "Drama", "Science Fiction", "Thriller", "Animation", "Family"].map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <select className="select" style={{ width: "auto" }} value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
          <option value="All">All Languages</option>
          <option value="Hindi">Hindi</option>
          <option value="English">English</option>
        </select>
      </div>

      {!q.trim() && searchHistory.length > 0 && (
        <div className="card card-pad" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <strong style={{ fontSize: 13.5, display: "flex", alignItems: "center", gap: 6 }}><Clock size={14} /> Recent Searches</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearSearchHistory}><Trash2 size={13} /> Clear</button>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {searchHistory.map((h) => <button key={h} type="button" className="cat-chip" onClick={() => setQ(h)}>{h}</button>)}
          </div>
        </div>
      )}

      {!q.trim() && (
        <div style={{ marginBottom: 18 }}>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Popular Searches</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {POPULAR.map((tag) => <button key={tag} type="button" className="cat-chip" onClick={() => setQ(tag)}>{tag}</button>)}
          </div>
        </div>
      )}

      {!results.length ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h3 style={{ margin: "0 0 6px" }}>No results found for "{q}"</h3>
          <p className="muted" style={{ margin: "0 0 14px" }}>Try another keyword or browse our top titles.</p>
          <Link to="/trending" className="btn btn-primary btn-sm">Explore Trending</Link>
        </div>
      ) : (
        <div className="ott-grid">
          {results.map((item) => <TitleCard key={`${item._type}-${item.id}`} item={item} type={item._type} />)}
        </div>
      )}
    </div>
  );
}
