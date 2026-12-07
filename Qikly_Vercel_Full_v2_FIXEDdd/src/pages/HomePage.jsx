import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import { FALLBACK_IMG } from "../lib/api";

export default function HomePage() {
  const { banners, categories, products, recentlyViewed, loadingStore } = useStore();
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    if (!banners.length) return;
    const t = setInterval(() => setSlide((s) => (s + 1) % banners.length), 5500);
    return () => clearInterval(t);
  }, [banners.length]);

  const activeBanner = banners[slide] || {
    badge: "NEW COLLECTION",
    title: "Upgrade Your Everyday Tech & Lifestyle",
    subtitle: "Curated products across India with UPI, Cards & Cash on Delivery.",
    ctaText: "Shop All Products",
    ctaLink: "/products",
  };

  const trending = useMemo(() => {
    const t = products.filter((p) => p.isTrending);
    return (t.length ? t : products).slice(0, 4);
  }, [products]);

  const bestsellers = useMemo(() => {
    const b = products.filter((p) => p.isBestseller);
    return (b.length ? b : products).slice(0, 4);
  }, [products]);

  const newArrivals = useMemo(() => {
    const n = products.filter((p) => p.isNewArrival);
    return (n.length ? n : products).slice(0, 4);
  }, [products]);

  const recentProducts = useMemo(() => {
    return recentlyViewed.map((id) => products.find((p) => p.id === id)).filter(Boolean).slice(0, 4);
  }, [recentlyViewed, products]);

  return (
    <div className="container">
      {/* Dynamic Promotional Hero Slider */}
      <section className="store-hero" style={{ position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="hero-pill">{activeBanner.badge || "FEATURED"}</span>
          {banners.length > 1 && (
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30, background: "rgba(255,255,255,0.16)", border: "none", color: "#fff" }}
                onClick={() => setSlide((s) => (s - 1 + banners.length) % banners.length)}
                aria-label="Previous slide"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30, background: "rgba(255,255,255,0.16)", border: "none", color: "#fff" }}
                onClick={() => setSlide((s) => (s + 1) % banners.length)}
                aria-label="Next slide"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
        <h1>{activeBanner.title}</h1>
        <p>{activeBanner.subtitle}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link to={activeBanner.ctaLink || "/products"} className="btn btn-primary">
            {activeBanner.ctaText || "Shop Now"} <ArrowRight size={15} />
          </Link>
          <Link
            to="/categories"
            className="btn btn-ghost"
            style={{ background: "rgba(255,255,255,0.14)", color: "#fff", borderColor: "rgba(255,255,255,0.22)" }}
          >
            Browse Categories
          </Link>
        </div>
      </section>

      {/* Featured Categories */}
      <section style={{ marginTop: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h2 className="section-heading">Shop by Category</h2>
          <Link to="/categories" style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>
            View All →
          </Link>
        </div>
        <div className="chip-scroll">
          {categories.map((c) => (
            <Link
              key={c.id}
              to={`/products?category=${encodeURIComponent(c.name)}`}
              className="card"
              style={{ flex: "0 0 132px", overflow: "hidden", textAlign: "center" }}
            >
              <img
                src={c.imageUrl || FALLBACK_IMG}
                alt={c.name}
                style={{ width: "100%", height: 84, objectFit: "cover" }}
              />
              <div style={{ padding: "8px 6px", fontWeight: 700, fontSize: 13 }}>{c.name}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trending Products */}
      <section style={{ marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 className="section-heading">Trending Now</h2>
          <Link to="/products?sort=popular" style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>
            See All →
          </Link>
        </div>
        {loadingStore ? (
          <div className="card card-pad muted">Loading products…</div>
        ) : (
          <div className="product-grid">
            {trending.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Offer Strip */}
      <section
        className="card card-pad"
        style={{
          marginTop: 24,
          background: "linear-gradient(135deg, rgba(79,70,229,0.12), rgba(37,99,235,0.12))",
          border: "1px solid var(--border)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <span className="hero-pill" style={{ background: "var(--primary)", color: "#fff" }}>
            SPECIAL OFFER
          </span>
          <h3 style={{ margin: "6px 0 2px", fontFamily: "Plus Jakarta Sans, sans-serif" }}>
            Extra 10% OFF with code WELCOME10
          </h3>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Valid on orders above ₹499. Free express shipping included!
          </p>
        </div>
        <Link to="/products" className="btn btn-primary btn-sm">
          Claim Offer
        </Link>
      </section>

      {/* Best Sellers */}
      <section style={{ marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 className="section-heading">Best Sellers</h2>
          <Link to="/products" style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>
            Explore All →
          </Link>
        </div>
        <div className="product-grid">
          {bestsellers.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* New Arrivals */}
      <section style={{ marginTop: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 className="section-heading">New Arrivals</h2>
          <Link to="/products?sort=newest" style={{ fontSize: 13, fontWeight: 700, color: "var(--accent)" }}>
            Latest →
          </Link>
        </div>
        <div className="product-grid">
          {newArrivals.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Recently Viewed */}
      {recentProducts.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <h2 className="section-heading" style={{ marginBottom: 12 }}>
            Recently Viewed
          </h2>
          <div className="product-grid">
            {recentProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Trust & Testimonials */}
      <section style={{ marginTop: 26 }}>
        <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
          <div className="card card-pad" style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Truck size={22} style={{ color: "var(--accent)" }} />
            <div>
              <strong style={{ fontSize: 13.5 }}>Fast Delivery</strong>
              <div className="muted" style={{ fontSize: 12 }}>Free above ₹499</div>
            </div>
          </div>
          <div className="card card-pad" style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <ShieldCheck size={22} style={{ color: "var(--success)" }} />
            <div>
              <strong style={{ fontSize: 13.5 }}>Secure Payments</strong>
              <div className="muted" style={{ fontSize: 12 }}>UPI, Cards & COD</div>
            </div>
          </div>
          <div className="card card-pad" style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Star size={22} style={{ color: "var(--warning)" }} />
            <div>
              <strong style={{ fontSize: 13.5 }}>Verified Reviews</strong>
              <div className="muted" style={{ fontSize: 12 }}>4.7★ avg customer rating</div>
            </div>
          </div>
          <div className="card card-pad" style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <Sparkles size={22} style={{ color: "var(--accent)" }} />
            <div>
              <strong style={{ fontSize: 13.5 }}>7-Day Easy Returns</strong>
              <div className="muted" style={{ fontSize: 12 }}>Hassle-free refunds</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
