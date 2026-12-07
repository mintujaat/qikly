import React from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useStore } from "./context/StoreContext";
import Navbar from "./components/Navbar";
import BottomDock from "./components/BottomDock";
import CartDrawer from "./components/CartDrawer";
import SupportModal from "./components/SupportModal";
import Footer from "./components/Footer";
import HomePage from "./pages/HomePage";
import AllProductsPage from "./pages/AllProductsPage";
import CategoriesPage from "./pages/CategoriesPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import SearchResultsPage from "./pages/SearchResultsPage";
import CartPage from "./pages/CartPage";
import WishlistPage from "./pages/WishlistPage";
import CheckoutPage from "./pages/CheckoutPage";
import PaymentSuccessPage from "./pages/PaymentSuccessPage";
import PaymentFailedPage from "./pages/PaymentFailedPage";
import AuthPage from "./pages/AuthPage";
import AuthCallbackPage from "./pages/AuthCallbackPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ProfilePage from "./pages/ProfilePage";
import OrdersPage from "./pages/OrdersPage";
import OrderDetailsPage from "./pages/OrderDetailsPage";
import OrderTrackingPage from "./pages/OrderTrackingPage";
import SavedAddressesPage from "./pages/SavedAddressesPage";
import MyReviewsPage from "./pages/MyReviewsPage";
import ContactUsPage from "./pages/ContactUsPage";
import AboutUsPage from "./pages/AboutUsPage";
import FaqPage from "./pages/FaqPage";
import LegalPage from "./pages/LegalPage";
import NotFoundPage from "./pages/NotFoundPage";
import AdminPage from "./pages/AdminPage";

export default function App() {
  const { settings, toastMsg, setChatOpen } = useStore();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  if (settings?.maintenanceMode && !isAdminRoute) {
    return (
      <div className="container page-wrap" style={{ maxWidth: 520, textAlign: "center", marginTop: 60 }}>
        <div className="card card-pad" style={{ padding: 36 }}>
          <h1 className="page-title">We'll Be Back Soon</h1>
          <p className="muted">
            {settings?.siteName || "Qikly Shop"} is currently undergoing scheduled maintenance. Please check back shortly!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Navbar />

      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<AllProductsPage />} />
          <Route path="/categories" element={<CategoriesPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/search" element={<SearchResultsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/payment/success" element={<PaymentSuccessPage />} />
          <Route path="/payment/failed" element={<PaymentFailedPage />} />
          <Route path="/login" element={<AuthPage defaultMode="login" />} />
          <Route path="/register" element={<AuthPage defaultMode="signup" />} />
          <Route path="/auth" element={<AuthPage defaultMode="login" />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailsPage />} />
          <Route path="/track-order" element={<OrderTrackingPage />} />
          <Route path="/track-order/:id" element={<OrderTrackingPage />} />
          <Route path="/addresses" element={<SavedAddressesPage />} />
          <Route path="/my-reviews" element={<MyReviewsPage />} />
          <Route path="/contact" element={<ContactUsPage />} />
          <Route path="/about" element={<AboutUsPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/privacy" element={<LegalPage type="privacy" />} />
          <Route path="/terms" element={<LegalPage type="terms" />} />
          <Route path="/refund-policy" element={<LegalPage type="refund" />} />
          <Route path="/shipping-policy" element={<LegalPage type="shipping" />} />
          {/* Hidden direct-URL Admin Dashboard */}
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin.html" element={<Navigate to="/admin" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      {!isAdminRoute && <Footer />}

      {!isAdminRoute && (
        <button
          type="button"
          className="chat-fab"
          onClick={() => setChatOpen(true)}
          aria-label="Open AI Support"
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
