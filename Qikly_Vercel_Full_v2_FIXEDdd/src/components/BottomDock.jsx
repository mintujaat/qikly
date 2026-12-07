import React from "react";
import { NavLink } from "react-router-dom";
import { Home, Package, ShoppingBag, User, Wallet } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function BottomDock() {
  const { me, cartCount, setCartOpen } = useStore();

  return (
    <nav className="bottom-dock" aria-label="Mobile quick navigation">
      <NavLink to="/" end className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Home size={20} />
        <span>Home</span>
      </NavLink>

      <button
        type="button"
        className="dock-item"
        onClick={() => setCartOpen(true)}
        style={{ background: "none", border: "none", position: "relative" }}
      >
        <div style={{ position: "relative" }}>
          <ShoppingBag size={20} />
          {cartCount > 0 && (
            <span className="cart-badge" style={{ top: -6, right: -9 }}>
              {cartCount}
            </span>
          )}
        </div>
        <span>Bag</span>
      </button>

      <NavLink to="/orders" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Package size={20} />
        <span>Orders</span>
      </NavLink>

      <NavLink to="/wallet" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Wallet size={20} />
        <span>Wallet</span>
      </NavLink>

      <NavLink
        to={me ? "/profile" : "/auth"}
        className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}
      >
        <User size={20} />
        <span>{me ? "Account" : "Login"}</span>
      </NavLink>
    </nav>
  );
}
