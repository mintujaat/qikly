import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import { apiFetch } from "../lib/api";

export default function AllProductsPage() {
  const { products: allLocal, categories } = useStore();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState(params.get("category") || "All");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [minDiscount, setMinDiscount] = useState("");
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState(params.get("sort") || "featured");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const brands = useMemo(() => Array.from(new Set(allLocal.map((p) => p.brand).filter(Boolean))), [allLocal]);
  const sizes = useMemo(() => Array.from(new Set(allLocal.flatMap((p) => p.variants?.sizes || []))), [allLocal]);
  const colors = useMemo(() => Array.from(new Set(allLocal.flatMap((p) => p.variants?.colors || []))), [allLocal]);

  useEffect(() => {
    const catParam = params.get("category");
    if (catParam) setCategory(catParam);
  }, [params]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams({
      category: category === "All" ? "" : category,
      brand,
      size,
      color,
      maxPrice,
      minRating,
      minDiscount,
      inStock: inStock ? "true" : "",
      sort,
      page: String(page),
      limit: "12",
    });
    apiFetch(`/api/products?${qs.toString()}`)
      .then((d) => {
        if (!cancelled) {
          setRows(d.products || []);
          setTotal(d.total || 0);
          setTotalPages(d.totalPages || 1);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [category, brand, size, color, maxPrice, minRating, minDiscount, inStock, sort, page]);

  function resetFilters() {
    setCategory("All");
    setBrand("");
    setSize("");
    setColor("");
    setMaxPrice("");
    setMinRating("");
    setMinDiscount("");
    setInStock(false);
    setSort("featured");
    setPage(1);
    setParams({});
  }

  const filterPanel = (
    <div className="form-stack">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong>Filters</strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
          Reset
        </button>
      </div>

      <div className="field">
        <label>Category</label>
        <select className="select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>
      </div>

      {brands.length > 0 && (
        <div className="field">
          <label>Brand</label>
          <select className="select" value={brand} onChange={(e) => { setBrand(e.target.value); setPage(1); }}>
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      )}

      <div className="field">
        <label>Max Price (₹)</label>
        <select className="select" value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setPage(1); }}>
          <option value="">Any Price</option>
          <option value="500">Under ₹500</option>
          <option value="1000">Under ₹1,000</option>
          <option value="2000">Under ₹2,000</option>
          <option value="5000">Under ₹5,000</option>
        </select>
      </div>

      {sizes.length > 0 && (
        <div className="field">
          <label>Size</label>
          <select className="select" value={size} onChange={(e) => { setSize(e.target.value); setPage(1); }}>
            <option value="">All Sizes</option>
            {sizes.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      )}

      {colors.length > 0 && (
        <div className="field">
          <label>Color</label>
          <select className="select" value={color} onChange={(e) => { setColor(e.target.value); setPage(1); }}>
            <option value="">All Colors</option>
            {colors.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      )}

      <div className="field">
        <label>Minimum Rating</label>
        <select className="select" value={minRating} onChange={(e) => { setMinRating(e.target.value); setPage(1); }}>
          <option value="">Any Rating</option>
          <option value="4">4★ & above</option>
          <option value="4.5">4.5★ & above</option>
        </select>
      </div>

      <div className="field">
        <label>Discount</label>
        <select className="select" value={minDiscount} onChange={(e) => { setMinDiscount(e.target.value); setPage(1); }}>
          <option value="">Any Discount</option>
          <option value="20">20% or more</option>
          <option value="40">40% or more</option>
          <option value="50">50% or more</option>
        </select>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
        <input type="checkbox" checked={inStock} onChange={(e) => { setInStock(e.target.checked); setPage(1); }} />
        In Stock Only
      </label>
    </div>
  );

  return (
    <div className="container page-wrap">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>
            {category === "All" ? "All Products" : category}
          </h1>
          <div className="muted" style={{ fontSize: 12.5 }}>{total} products found</div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMobileFilterOpen(true)}>
            <SlidersHorizontal size={14} /> Filters
          </button>
          <select className="sort-select" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="featured">Featured</option>
            <option value="popular">Popularity</option>
            <option value="newest">Newest Arrivals</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
            <option value="rating">Customer Ratings</option>
          </select>
        </div>
      </div>

      <div className="catalog-layout">
        <aside className="card card-pad filter-sidebar">{filterPanel}</aside>

        <div>
          {loading ? (
            <div className="card card-pad muted">Loading products…</div>
          ) : !rows.length ? (
            <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
              <h3 style={{ margin: "0 0 6px" }}>No matching products</h3>
              <p className="muted" style={{ margin: "0 0 14px" }}>Try adjusting your filters.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="product-grid">
                {rows.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {totalPages > 1 && (
                <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 20 }}>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Prev
                  </button>
                  <span style={{ alignSelf: "center", fontSize: 13 }}>
                    Page {page} of {totalPages}
                  </span>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {mobileFilterOpen && (
        <div className="drawer-backdrop" onClick={(e) => e.target === e.currentTarget && setMobileFilterOpen(false)}>
          <aside className="drawer-sheet">
            <div className="drawer-head">
              <strong>Filter Products</strong>
              <button type="button" className="icon-btn" onClick={() => setMobileFilterOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="drawer-body">{filterPanel}</div>
            <div className="drawer-foot">
              <button type="button" className="btn btn-primary btn-full" onClick={() => setMobileFilterOpen(false)}>
                Apply Filters ({total})
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
