import React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Bell, Clock, Download, Globe, Search, Settings } from "lucide-react";
import { useOtt } from "../context/OttContext";

export default function Navbar() {
  const { settings, announcements, prefs, setPrefs, t, installPrompt, triggerInstall, remainingText, accessUnlocked } = useOtt();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  function toggleLang() {
    setPrefs((p) => ({ ...p, language: p.language === "en" ? "hi" : "en" }));
  }

  return (
    <header className="ott-header">
      <div className="container ott-header-inner">
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <Link to="/" className="vx-logo" style={{ flexShrink: 0 }}>
            {settings?.siteName || "VEXION"}
          </Link>
          {remainingText && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "4px 8px",
                borderRadius: 999,
                background: "rgba(34, 197, 94, 0.16)",
                border: "1px solid rgba(34, 197, 94, 0.45)",
                color: "#4ade80",
                fontSize: 11,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
              title="Time left until automatic logout"
            >
              <Clock size={11} /> {remainingText}
            </span>
          )}
        </div>

        {(accessUnlocked || isAdminRoute) && (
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
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {installPrompt && (
            <button type="button" className="btn btn-primary btn-sm" onClick={triggerInstall}>
              <Download size={13} /> Install
            </button>
          )}
          <button type="button" className="icon-btn" onClick={toggleLang} aria-label="Switch Language" title="English / हिन्दी">
            <Globe size={16} />
          </button>
          {(accessUnlocked || isAdminRoute) && (
            <>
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
            </>
          )}
        </div>
      </div>
    </header>
  );
}
