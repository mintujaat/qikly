import React from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { useOtt } from "./context/OttContext";
import Navbar from "./components/Navbar";
import BottomDock from "./components/BottomDock";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import CatalogPage from "./pages/CatalogPage";
import MovieDetailPage from "./pages/MovieDetailPage";
import SeriesDetailPage from "./pages/SeriesDetailPage";
import WatchPlayerPage from "./pages/WatchPlayerPage";
import SearchPage from "./pages/SearchPage";
import MyListPage from "./pages/MyListPage";
import ContinueWatchingPage from "./pages/ContinueWatchingPage";
import DownloadsPage from "./pages/DownloadsPage";
import NotificationsPage from "./pages/NotificationsPage";
import SettingsPage from "./pages/SettingsPage";
import { AccessCodeGatePage, GetCodePage } from "./pages/AccessPages";
import { ContactUsPage, HelpCenterPage, NotFoundPage, StaticDocPage } from "./pages/InfoPages";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const { data, loading, settings, toastMsg, accessUnlocked } = useOtt();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");
  const isAccessRoute = location.pathname === "/access" || location.pathname === "/get-code";

  if (settings?.maintenanceMode && !isAdminRoute) {
    return (
      <div className="container" style={{ maxWidth: 480, paddingTop: 60, textAlign: "center" }}>
        <div className="card card-pad" style={{ padding: 36 }}>
          <h1 style={{ fontFamily: "Outfit, sans-serif" }}>Scheduled Maintenance</h1>
          <p className="muted">{settings?.siteName || "VEXION"} is upgrading its streaming servers. Please check back shortly.</p>
        </div>
      </div>
    );
  }

  const gateLocked = !isAdminRoute && !isAccessRoute && !accessUnlocked;

  return (
    <div className="ott-shell">
      <Navbar />
      <main style={{ flex: 1 }}>
        {loading && !data && !isAdminRoute && !isAccessRoute ? (
          <div className="container" style={{ maxWidth: 420, paddingTop: 36 }}>
            <div className="card card-pad muted" style={{ textAlign: "center" }}>Loading {settings?.siteName || "VEXION"}…</div>
          </div>
        ) : gateLocked ? (
          <AccessCodeGatePage />
        ) : (
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/movies" element={<CatalogPage mode="movies" title="Movies" />} />
            <Route path="/series" element={<CatalogPage mode="series" title="Web Series" />} />
            <Route path="/tv-shows" element={<CatalogPage mode="tv" title="TV Shows" />} />
            <Route path="/new-popular" element={<CatalogPage mode="new" title="New & Popular" />} />
            <Route path="/trending" element={<CatalogPage mode="trending" title="Trending Now" />} />
            <Route path="/top-10" element={<CatalogPage mode="top10" title="Top 10 in India" />} />
            <Route path="/genres" element={<CatalogPage mode="genres" title="Browse Genres" />} />
            <Route path="/genres/:slug" element={<CatalogPage mode="genres" title="Genre" />} />
            <Route path="/kids" element={<CatalogPage mode="kids" title="Kids Section" />} />

            <Route path="/movie/:id" element={<MovieDetailPage />} />
            <Route path="/series/:id" element={<SeriesDetailPage />} />
            <Route path="/series/:id/season/:seasonNum" element={<SeriesDetailPage />} />
            <Route path="/watch/:type/:id" element={<WatchPlayerPage />} />

            <Route path="/search" element={<SearchPage />} />
            <Route path="/my-list" element={<MyListPage />} />
            <Route path="/continue-watching" element={<ContinueWatchingPage />} />
            <Route path="/downloads" element={<DownloadsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            <Route path="/access" element={<AccessCodeGatePage />} />
            <Route path="/get-code" element={<GetCodePage />} />

            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/about" element={<StaticDocPage title="About Us" field="about" />} />
            <Route path="/contact" element={<ContactUsPage />} />
            <Route path="/privacy" element={<StaticDocPage title="Privacy Policy" field="privacy" />} />
            <Route path="/terms" element={<StaticDocPage title="Terms & Conditions" field="terms" />} />
            <Route path="/licensing" element={<StaticDocPage title="Content Licensing" field="licensing" />} />

            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        )}
      </main>
      {!isAdminRoute && accessUnlocked && <Footer />}
      {!isAdminRoute && accessUnlocked && <BottomDock />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </div>
  );
}
