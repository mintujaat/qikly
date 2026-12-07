import React from "react";
import { NavLink } from "react-router-dom";
import { Grid, Home, Package, ShoppingBag, User } from "lucide-react";
import { useStore } from "../context/StoreContext";

export default function BottomDock() {
  const { me, cartCount } = useStore();

  return (
    <nav className="bottom-dock" aria-label="Mobile quick navigation">
      <NavLink to="/" end className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Home size={20} />
        <span>Home</span>
      </NavLink>

      <NavLink to="/categories" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Grid size={20} />
        <span>Categories</span>
      </NavLink>

      <NavLink to="/cart" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <div style={{ position: "relative" }}>
          <ShoppingBag size={20} />
          {cartCount > 0 && (
            <span className="cart-badge" style={{ top: -6, right: -9 }}>
              {cartCount}
            </span>
          )}
        </div>
        <span>Cart</span>
      </NavLink>

      <NavLink to="/orders" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Package size={20} />
        <span>Orders</span>
      </NavLink>

      <NavLink
        to={me ? "/profile" : "/login"}
        className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}
      >
        <User size={20} />
        <span>{me ? "Account" : "Login"}</span>
      </NavLink>
    </nav>
  );
}
