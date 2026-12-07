import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Cloud, Search, Send, ShieldCheck, X, Zap } from "lucide-react";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import { getProductCategory } from "../lib/api";

export default function HomePage() {
  const { settings, products, loadingStore, setCartOpen, wishlist } = useStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("featured");
  const [onlyWish, setOnlyWish] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(["All"]);
    products.forEach((p) => set.add(getProductCategory(p)));
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    let rows = [...products];
    if (onlyWish) rows = rows.filter((p) => wishlist.includes(p.id));
    if (category !== "All") rows = rows.filter((p) => getProductCategory(p) === category);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      rows = rows.filter((p) =>
        `${p.title || ""} ${p.description || ""} ${getProductCategory(p)}`.toLowerCase().includes(q)
      );
    }
    if (sort === "low") rows.sort((a, b) => a.amount - b.amount);
    if (sort === "high") rows.sort((a, b) => b.amount - a.amount);
    if (sort === "name") rows.sort((a, b) => String(a.title).localeCompare(String(b.title)));
    return rows;
  }, [products, onlyWish, wishlist, category, query, sort]);

  return (
    <div className="container">
      {/* Modern Store Hero */}
      <section className="store-hero">
        <div className="hero-pills">
          <span className="hero-pill">⚡ EXPRESS DELIVERY</span>
          <span className="hero-pill">VERIFIED DEALS</span>
        </div>
        <h1>{settings?.heroTitle || "Everyday Essentials, Unbeatable Prices"}</h1>
        <p>
          {settings?.heroText ||
            "Shop curated electronics, fashion, gadgets & home essentials with instant Razorpay wallet checkout."}
        </p>
        <div className="hero-cta-row">
          <a href="#catalog" className="btn btn-primary">
            Shop Now
          </a>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setCartOpen(true)}
            style={{ background: "rgba(255,255,255,0.14)", color: "#ffffff", borderColor: "rgba(255,255,255,0.22)" }}
          >
            View Bag
          </button>
        </div>
      </section>

      {/* Search Bar */}
      <div className="search-box">
        <Search size={17} className="muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search earbuds, watches, lamps, bags…"
          aria-label="Search products"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            style={{ background: "none", border: "none", color: "var(--muted)", padding: 4 }}
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Category Chips */}
      <div className="chip-scroll" role="tablist" aria-label="Product categories">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`cat-chip ${!onlyWish && category === cat ? "active" : ""}`}
            onClick={() => {
              setOnlyWish(false);
              setCategory(cat);
            }}
          >
            {cat}
          </button>
        ))}
        <button
          type="button"
          className={`cat-chip ${onlyWish ? "active" : ""}`}
          onClick={() => setOnlyWish((v) => !v)}
        >
          ❤️ Wishlist ({wishlist.length})
        </button>
      </div>

      {/* Shop Catalog */}
      <section id="catalog">
        <div className="shop-toolbar">
          <div>
            <h2 className="section-heading">
              {onlyWish ? "Saved Wishlist" : category === "All" ? "Featured Products" : category}
            </h2>
            <div className="muted" style={{ fontSize: 12 }}>
              {filtered.length} product{filtered.length === 1 ? "" : "s"}
            </div>
          </div>

          <select
            className="sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
          >
            <option value="featured">Featured</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>

        {loadingStore ? (
          <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
            <div className="muted">Loading store catalog…</div>
          </div>
        ) : !filtered.length ? (
          <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
            <h3 style={{ margin: "0 0 6px" }}>No products found</h3>
            <p className="muted" style={{ margin: "0 0 14px", fontSize: 13.5 }}>
              Try another search keyword or switch category.
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQuery("");
                setCategory("All");
                setOnlyWish(false);
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="product-grid">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Store Highlights */}
      <section className="trust-grid">
        <div className="card trust-card">
          <div className="trust-icon">
            <Zap size={18} />
          </div>
          <div>
            <h4>1-Tap Checkout</h4>
            <p>Instant Razorpay & wallet checkout built for mobile.</p>
          </div>
        </div>
        <div className="card trust-card">
          <div className="trust-icon">
            <Send size={18} />
          </div>
          <div>
            <h4>Live Deal Drops</h4>
            <p>Fresh arrivals & updates posted live on Telegram.</p>
          </div>
        </div>
        <div className="card trust-card">
          <div className="trust-icon">
            <Cloud size={18} />
          </div>
          <div>
            <h4>Fast Media CDN</h4>
            <p>Crisp product photos powered by Cloudflare R2.</p>
          </div>
        </div>
        <div className="card trust-card">
          <div className="trust-icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <h4>24×7 AI Support</h4>
            <p>Instant help for product & order questions.</p>
          </div>
        </div>
      </section>

      {/* Footer (Admin link hidden) */}
      <footer className="site-footer">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <span className="brand-mark" style={{ width: 28, height: 28, fontSize: 14 }}>
            Q
          </span>
          <strong style={{ color: "var(--text)" }}>{settings?.siteName || "Qikly Shop"}</strong>
        </div>
        <p style={{ margin: "0 0 10px", maxWidth: 460 }}>
          {settings?.tagline || "Smart everyday shopping with fast mobile checkout."}
        </p>
        <div className="footer-links-row">
          <Link to="/orders">My Orders</Link>
          <Link to="/wallet">Wallet</Link>
          <Link to="/refer">Refer & Earn</Link>
          <Link to="/support">Support</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/refund">Refunds</Link>
        </div>
        <div style={{ fontSize: 12, opacity: 0.78 }}>
          © {new Date().getFullYear()} {settings?.siteName || "Qikly Shop"}.{" "}
          {settings?.supportEmail ? `Support: ${settings.supportEmail}` : ""}
        </div>
      </footer>
    </div>
  );
}
