import React, { useMemo, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Heart, Moon, Search, ShoppingBag, Sun, User } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { FALLBACK_IMG, formatMoney } from "../lib/api";

export default function Navbar() {
  const navigate = useNavigate();
  const {
    settings,
    products,
    me,
    cartCount,
    wishlist,
    setCartOpen,
    theme,
    toggleTheme,
    recordSearch,
  } = useStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [focused, setFocused] = useState(false);

  const suggestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => `${p.title} ${p.category} ${p.brand}`.toLowerCase().includes(q))
      .slice(0, 5);
  }, [searchTerm, products]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return navigate("/search");
    recordSearch(q);
    setFocused(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <>
      <div className="announcement-bar">
        {settings?.marqueeText || "⚡ Free Express Delivery above ₹499 • Use code WELCOME10 • UPI & COD Available"}
      </div>
      <header className="top-header">
        <div className="container top-header-inner">
          <Link to="/" className="brand-link">
            <span className="brand-mark">{settings?.logoText || "Q"}</span>
            <span className="brand-title">{settings?.siteName || "Qikly Shop"}</span>
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/products">All Products</NavLink>
            <NavLink to="/categories">Categories</NavLink>
            <NavLink to="/orders">Orders</NavLink>
            <NavLink to="/track-order">Track</NavLink>
          </nav>

          {/* Desktop Live Search with Suggestions */}
          <div className="header-search">
            <form onSubmit={handleSearchSubmit} className="search-box">
              <Search size={16} className="muted" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setTimeout(() => setFocused(false), 180)}
                placeholder="Search products, brands, categories…"
                aria-label="Search store"
              />
            </form>
            {focused && suggestions.length > 0 && (
              <div className="suggest-dropdown">
                {suggestions.map((p) => (
                  <Link
                    key={p.id}
                    to={`/product/${encodeURIComponent(p.id)}`}
                    className="suggest-item"
                    onClick={() => setFocused(false)}
                  >
                    <img
                      src={p.imageUrl || FALLBACK_IMG}
                      alt={p.title}
                      style={{ width: 34, height: 34, borderRadius: 8, objectFit: "cover" }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {p.title}
                      </div>
                      <div className="muted" style={{ fontSize: 11.5 }}>
                        {p.category} • {formatMoney(p.amount)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="header-actions">
            <Link to="/search" className="icon-btn" aria-label="Search">
              <Search size={18} />
            </Link>

            <Link to="/wishlist" className="icon-btn" aria-label="Wishlist">
              <Heart size={18} />
              {wishlist.length > 0 && <span className="cart-badge">{wishlist.length}</span>}
            </Link>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping cart (${cartCount})`}
            >
              <ShoppingBag size={18} />
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>

            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Switch theme">
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {me ? (
              <Link to="/profile" className="icon-btn" aria-label="My account">
                {me.profileImage ? (
                  <img
                    src={me.profileImage}
                    alt={me.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 10 }}
                  />
                ) : (
                  <User size={18} />
                )}
              </Link>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm">
                Login
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
