import React from "react";
import { Link, NavLink } from "react-router-dom";
import { Bell, Clock, Download, Globe, Search, Settings } from "lucide-react";
import { useOtt } from "../context/OttContext";

export default function Navbar() {
  const { settings, announcements, prefs, setPrefs, t, installPrompt, triggerInstall, remainingText } = useOtt();

  function toggleLang() {
    setPrefs((p) => ({ ...p, language: p.language === "en" ? "hi" : "en" }));
  }

  return (
    <header className="ott-header">
      <div className="container ott-header-inner">
        <Link to="/" className="vx-logo">
          {settings?.siteName || "VEXION"}
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          <NavLink to="/" end>{t.home}</NavLink>
          <NavLink to="/movies">{t.movies}</NavLink>
          <NavLink to="/series">{t.series}</NavLink>
          <NavLink to="/tv-shows">{t.tvShows}</NavLink>
          <NavLink to="/new-popular">New & Popular</NavLink>
          <NavLink to="/genres">{t.genres}</NavLink>
          <NavLink to="/my-list">{t.myList}</NavLink>
          <NavLink to="/kids">{t.kids}</NavLink>
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {remainingText && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "5px 9px",
                borderRadius: 999,
                background: "rgba(34, 197, 94, 0.14)",
                border: "1px solid rgba(34, 197, 94, 0.35)",
                color: "#4ade80",
                fontSize: 11.5,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
              title="Active access code time remaining"
            >
              <Clock size={12} /> {remainingText}
            </span>
          )}
          {installPrompt && (
            <button type="button" className="btn btn-primary btn-sm" onClick={triggerInstall}>
              <Download size={13} /> Install
            </button>
          )}
          <button type="button" className="icon-btn" onClick={toggleLang} aria-label="Switch Language" title="English / हिन्दी">
            <Globe size={16} />
          </button>
          <Link to="/search" className="icon-btn" aria-label="Search">
            <Search size={17} />
          </Link>
          <Link to="/notifications" className="icon-btn" aria-label="Notifications">
            <Bell size={17} />
            {announcements.length > 0 && (
              <span style={{ position: "absolute", top: 6, right: 6, width: 7, height: 7, borderRadius: 999, background: "var(--primary)" }} />
            )}
          </Link>
          <Link to="/settings" className="icon-btn" aria-label="Settings">
            <Settings size={17} />
          </Link>
        </div>
      </div>
    </header>
  );
}
