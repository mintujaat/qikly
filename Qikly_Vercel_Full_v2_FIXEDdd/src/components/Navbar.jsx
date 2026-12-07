import React from "react";
import { Link, NavLink } from "react-router-dom";
import { Moon, ShoppingBag, Sun, User, Wallet } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { formatMoney } from "../lib/api";

export default function Navbar() {
  const { settings, me, balance, cartCount, setCartOpen, theme, toggleTheme } = useStore();
  const siteName = settings?.siteName || "Qikly Diwali";
  const marquee =
    settings?.marqueeText ||
    "🪔 Diwali Mega Sale Live • Free Festive Delivery • Instant Wallet Checkout •";

  return (
    <>
      <div className="announcement-bar">{marquee}</div>
      <header className="top-header">
        <div className="container top-header-inner">
          <Link to="/" className="brand-link">
            <span className="brand-mark">Q</span>
            <span className="brand-title">{siteName}</span>
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/orders">My Orders</NavLink>
            <NavLink to="/wallet">Wallet</NavLink>
            <NavLink to="/refer">Refer & Earn</NavLink>
            <NavLink to="/support">AI Support</NavLink>
            <NavLink to="/admin">Admin</NavLink>
          </nav>

          <div className="header-actions">
            {me && (
              <Link to="/wallet" className="wallet-chip" aria-label="Wallet balance">
                <Wallet size={14} />
                <span>{formatMoney(balance)}</span>
              </Link>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping bag (${cartCount})`}
            >
              <ShoppingBag size={18} />
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {me ? (
              <Link to="/profile" className="icon-btn" aria-label="My account">
                {me.profileImage ? (
                  <img
                    src={me.profileImage}
                    alt={me.name || "User"}
                    style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 10 }}
                  />
                ) : (
                  <User size={18} />
                )}
              </Link>
            ) : (
              <Link to="/auth" className="btn btn-primary btn-sm">
                Login
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
