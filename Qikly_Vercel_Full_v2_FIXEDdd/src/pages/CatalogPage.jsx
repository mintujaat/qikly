import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Lock, Smile } from "lucide-react";
import { useOtt } from "../context/OttContext";
import TitleCard from "../components/TitleCard";

export default function CatalogPage({ mode = "movies", title = "Movies" }) {
  const { slug } = useParams();
  const { movies, series, categories, prefs, setPrefs, showToast } = useOtt();
  const [selectedGenre, setSelectedGenre] = useState(slug || "All");
  const [pinInput, setPinInput] = useState("");

  const items = useMemo(() => {
    if (mode === "series") return series.map((s) => ({ ...s, _type: "series" }));
    if (mode === "tv") return series.filter((s) => s.contentType === "tv" || s.contentType === "series").map((s) => ({ ...s, _type: "series" }));
    if (mode === "trending") return movies.filter((m) => m.isTrending).map((m) => ({ ...m, _type: "movie" }));
    if (mode === "top10") return [...movies].sort((a, b) => (a.trendingRank || 99) - (b.trendingRank || 99)).slice(0, 10).map((m) => ({ ...m, _type: "movie" }));
    if (mode === "kids") return [...movies.filter((m) => m.isKids).map((m) => ({ ...m, _type: "movie" })), ...series.filter((s) => s.isKids).map((s) => ({ ...s, _type: "series" }))];
    if (mode === "new") return [...movies.map((m) => ({ ...m, _type: "movie" })), ...series.map((s) => ({ ...s, _type: "series" }))];

    let list = movies.map((m) => ({ ...m, _type: "movie" }));
    if (selectedGenre !== "All") {
      list = list.filter((m) => (m.genres || []).some((g) => g.toLowerCase() === selectedGenre.toLowerCase()));
    }
    return list;
  }, [mode, movies, series, selectedGenre]);

  function toggleKidsMode() {
    if (prefs.kidsMode && prefs.parentalPin) {
      if (pinInput !== prefs.parentalPin) {
        return showToast("Incorrect Parental PIN.");
      }
      setPinInput("");
    }
    setPrefs((p) => ({ ...p, kidsMode: !p.kidsMode }));
    showToast(prefs.kidsMode ? "Exited Kids Mode" : "Kids Mode Activated");
  }

  return (
    <div className="container" style={{ paddingTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontFamily: "Outfit, sans-serif" }}>
          {mode === "genres" && selectedGenre !== "All" ? selectedGenre : title}
        </h1>

        {mode === "kids" && (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {prefs.kidsMode && prefs.parentalPin && (
              <input
                type="password"
                className="input"
                style={{ width: 120, padding: "6px 10px" }}
                placeholder="Exit PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
              />
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={toggleKidsMode}>
              {prefs.kidsMode ? <><Lock size={14} /> Exit Kids Mode</> : <><Smile size={14} /> Enable Kids Mode</>}
            </button>
          </div>
        )}
      </div>

      {(mode === "genres" || mode === "movies") && (
        <div className="chip-scroll" style={{ marginBottom: 14 }}>
          {["All", ...categories].map((g) => (
            <button key={g} type="button" className={`cat-chip ${selectedGenre === g ? "active" : ""}`} onClick={() => setSelectedGenre(g)}>
              {g}
            </button>
          ))}
        </div>
      )}

      {!items.length ? (
        <div className="card card-pad muted" style={{ textAlign: "center", padding: 36 }}>
          No titles found in this section.
        </div>
      ) : (
        <div className="ott-grid">
          {items.map((item) => (
            <TitleCard key={`${item._type}-${item.id}`} item={item} type={item._type} />
          ))}
        </div>
      )}
    </div>
  );
}
