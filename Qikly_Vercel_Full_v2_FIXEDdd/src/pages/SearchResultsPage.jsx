import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Clock, Search, Trash2, X } from "lucide-react";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";

const POPULAR_SEARCHES = ["Earbuds", "Smart Watch", "Desk Lamp", "Backpack", "Headphones", "Skincare"];

export default function SearchResultsPage() {
  const [params, setParams] = useSearchParams();
  const { products, searchHistory, recordSearch, clearSearchHistory } = useStore();
  const [query, setQuery] = useState(params.get("q") || "");

  useEffect(() => {
    setQuery(params.get("q") || "");
  }, [params]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) =>
      `${p.title} ${p.description} ${p.category} ${p.subcategory} ${p.brand}`.toLowerCase().includes(q)
    );
  }, [query, products]);

  function runSearch(term) {
    setQuery(term);
    if (term.trim()) {
      recordSearch(term.trim());
      setParams({ q: term.trim() });
    } else {
      setParams({});
    }
  }

  return (
    <div className="container page-wrap">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query);
        }}
        className="search-box"
        style={{ marginBottom: 16 }}
      >
        <Search size={18} className="muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search products, brands, categories…"
          autoFocus
        />
        {query && (
          <button
            type="button"
            onClick={() => runSearch("")}
            style={{ background: "none", border: "none", color: "var(--muted)" }}
          >
            <X size={16} />
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-sm">
          Search
        </button>
      </form>

      {!query.trim() ? (
        <div className="form-stack">
          {searchHistory.length > 0 && (
            <div className="card card-pad">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Clock size={15} /> Recent Searches
                </strong>
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearSearchHistory}>
                  <Trash2 size={13} /> Clear
                </button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {searchHistory.map((h) => (
                  <button key={h} type="button" className="cat-chip" onClick={() => runSearch(h)}>
                    {h}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="card card-pad">
            <strong style={{ display: "block", marginBottom: 10 }}>Popular Searches</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {POPULAR_SEARCHES.map((tag) => (
                <button key={tag} type="button" className="cat-chip" onClick={() => runSearch(tag)}>
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : !results.length ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h3 style={{ margin: "0 0 6px" }}>No results for "{query}"</h3>
          <p className="muted" style={{ margin: "0 0 14px" }}>
            Try searching for one of our popular items below:
          </p>
          <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8 }}>
            {POPULAR_SEARCHES.map((tag) => (
              <button key={tag} type="button" className="cat-chip" onClick={() => runSearch(tag)}>
                {tag}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
            Showing {results.length} result{results.length === 1 ? "" : "s"} for "{query}"
          </div>
          <div className="product-grid">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
