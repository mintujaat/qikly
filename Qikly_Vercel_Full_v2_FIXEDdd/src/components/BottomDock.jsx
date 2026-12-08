import React from "react";
import { NavLink } from "react-router-dom";
import { Bookmark, Film, Home, Search, Smile } from "lucide-react";

export default function BottomDock() {
  return (
    <nav className="bottom-dock" aria-label="Mobile navigation">
      <NavLink to="/" end className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Home size={19} />
        <span>Home</span>
      </NavLink>
      <NavLink to="/movies" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Film size={19} />
        <span>Movies</span>
      </NavLink>
      <NavLink to="/search" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Search size={19} />
        <span>Search</span>
      </NavLink>
      <NavLink to="/my-list" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Bookmark size={19} />
        <span>My List</span>
      </NavLink>
      <NavLink to="/kids" className={({ isActive }) => `dock-item ${isActive ? "active" : ""}`}>
        <Smile size={19} />
        <span>Kids</span>
      </NavLink>
    </nav>
  );
}
