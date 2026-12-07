import React from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useStore } from "./context/StoreContext";
import Navbar from "./components/Navbar";
import BottomDock from "./components/BottomDock";
import CartDrawer from "./components/CartDrawer";
import SupportModal from "./components/SupportModal";
import HomePage from "./pages/HomePage";
import ProductDetailPage from "./pages/ProductDetailPage";
import OrdersPage from "./pages/OrdersPage";
import WalletPage from "./pages/WalletPage";
import TransactionsPage from "./pages/TransactionsPage";
import ProfilePage from "./pages/ProfilePage";
import ReferPage from "./pages/ReferPage";
import AuthPage from "./pages/AuthPage";
import SupportPage from "./pages/SupportPage";
import LegalPage from "./pages/LegalPage";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const { toastMsg, setChatOpen } = useStore();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  return (
    <div className="app-shell">
      <Navbar />

      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/refer" element={<ReferPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/privacy" element={<LegalPage type="privacy" />} />
          <Route path="/terms" element={<LegalPage type="terms" />} />
          <Route path="/refund" element={<LegalPage type="refund" />} />
          <Route path="/admin" element={<AdminPage />} />

          {/* Seamless redirects from legacy .html routes */}
          <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
          <Route path="/auth.html" element={<Navigate to="/auth" replace />} />
          <Route path="/profile.html" element={<Navigate to="/profile" replace />} />
          <Route path="/active-plans.html" element={<Navigate to="/orders" replace />} />
          <Route path="/transactions.html" element={<Navigate to="/transactions" replace />} />
          <Route path="/withdrawal.html" element={<Navigate to="/wallet" replace />} />
          <Route path="/refer.html" element={<Navigate to="/refer" replace />} />
          <Route path="/chat.html" element={<Navigate to="/support" replace />} />
          <Route path="/privacy.html" element={<Navigate to="/privacy" replace />} />
          <Route path="/terms.html" element={<Navigate to="/terms" replace />} />
          <Route path="/refund.html" element={<Navigate to="/refund" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {!isAdminRoute && (
        <button
          type="button"
          className="chat-fab"
          onClick={() => setChatOpen(true)}
          aria-label="Open AI Shopping Assistant"
        >
          <Sparkles size={20} />
        </button>
      )}

      <BottomDock />
      <CartDrawer />
      <SupportModal />

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
