import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { FALLBACK_IMG } from "../lib/api";

export default function CategoriesPage() {
  const { categories, products } = useStore();

  return (
    <div className="container page-wrap">
      <h1 className="page-title">Product Categories</h1>
      <p className="muted" style={{ margin: "0 0 16px", fontSize: 13.5 }}>
        Browse our curated collections by category.
      </p>

      <div className="product-grid">
        {categories.map((cat) => {
          const count = products.filter((p) => p.category.toLowerCase() === cat.name.toLowerCase()).length;
          return (
            <Link
              key={cat.id}
              to={`/products?category=${encodeURIComponent(cat.name)}`}
              className="product-card"
            >
              <div className="product-media">
                <img src={cat.imageUrl || FALLBACK_IMG} alt={cat.name} />
              </div>
              <div className="product-body">
                <h3 className="product-title" style={{ minHeight: "auto", marginBottom: 4 }}>
                  {cat.name}
                </h3>
                <p className="muted" style={{ margin: "0 0 6px", fontSize: 12 }}>
                  {cat.description}
                </p>
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>
                  {count} Product{count === 1 ? "" : "s"} →
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
