import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch, formatMoney } from "../lib/api";

const StoreContext = createContext(null);

const CART_KEY = "qikly_shop_cart_v3";
const WISH_KEY = "qikly_shop_wish_v3";
const THEME_KEY = "qikly_shop_theme_v3";

export function StoreProvider({ children }) {
  const [publicData, setPublicData] = useState(null);
  const [publicConfig, setPublicConfig] = useState({
    razorpayKeyId: "",
    googleClientId: "",
    supabaseUrl: "",
    supabasePublishableKey: "",
    supabaseAuthCallbackUrl: "",
  });
  const [loadingStore, setLoadingStore] = useState(true);
  const [me, setMe] = useState(null);
  const [balance, setBalance] = useState(0);
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(WISH_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || "light");
  const [cartOpen, setCartOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const showToast = useCallback((msg) => {
    setToastMsg(String(msg || ""));
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(""), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(WISH_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const refreshStore = useCallback(async () => {
    try {
      const [data, cfg] = await Promise.all([
        apiFetch("/api/public/data"),
        apiFetch("/api/public/config").catch(() => ({})),
      ]);
      setPublicData(data);
      setPublicConfig((prev) => ({ ...prev, ...cfg }));
      if (data?.settings?.siteName) {
        document.title = `${data.settings.siteName} — Online Store`;
      }
    } catch (e) {
      showToast(e.message || "Could not load store.");
    } finally {
      setLoadingStore(false);
    }
  }, [showToast]);

  const refreshMe = useCallback(async () => {
    try {
      const res = await apiFetch("/api/auth/me");
      if (res.authenticated) {
        setMe(res.user);
        setBalance(Number(res.balance || 0));
      } else {
        setMe(null);
        setBalance(0);
      }
    } catch {
      setMe(null);
      setBalance(0);
    }
  }, []);

  useEffect(() => {
    refreshStore();
    refreshMe();
  }, [refreshStore, refreshMe]);

  const products = useMemo(() => {
    const raw = publicData?.products || [];
    return raw.map((p) => ({
      ...p,
      amount: Number(p.amount || 0),
      mrp: Number(p.mrp || 0),
    }));
  }, [publicData]);

  const addToCart = useCallback(
    (productId) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.id === productId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], qty: Math.min(10, copy[idx].qty + 1) };
          return copy;
        }
        return [...prev, { id: productId, qty: 1 }];
      });
      showToast("Added to shopping bag");
    },
    [showToast]
  );

  const updateCartQty = useCallback((productId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === productId ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const removeFromCart = useCallback((productId) => {
    setCart((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? "Removed from wishlist" : "Saved to wishlist");
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [showToast]
  );

  const cartItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.id);
        return product ? { ...item, product } : null;
      })
      .filter(Boolean);
  }, [cart, products]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.qty || 1), 0),
    [cartItems]
  );

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.product.amount) * Number(item.qty), 0),
    [cartItems]
  );

  const buySingleProduct = useCallback(
    async (product, navigate) => {
      if (!me) {
        showToast("Please login first to place your order.");
        navigate(`/auth?next=${encodeURIComponent(window.location.pathname)}`);
        return false;
      }
      if (balance < Number(product.amount)) {
        const diff = Number(product.amount) - balance;
        showToast(`Add ${formatMoney(diff)} more to your wallet.`);
        navigate("/wallet");
        return false;
      }
      try {
        showToast("Placing your order…");
        const r = await apiFetch("/api/orders/buy", {
          method: "POST",
          body: JSON.stringify({ productId: product.id }),
        });
        setBalance(Number(r.balance || 0));
        removeFromCart(product.id);
        showToast("Order placed successfully!");
        navigate("/orders");
        return true;
      } catch (e) {
        showToast(e.message || "Could not place order.");
        return false;
      }
    },
    [me, balance, showToast, removeFromCart]
  );

  const checkoutCart = useCallback(
    async (navigate) => {
      if (!cartItems.length) {
        showToast("Your shopping bag is empty.");
        return false;
      }
      if (!me) {
        setCartOpen(false);
        showToast("Please login to checkout.");
        navigate("/auth?next=/");
        return false;
      }
      if (balance < cartTotal) {
        setCartOpen(false);
        showToast(`Add ${formatMoney(cartTotal - balance)} more to your wallet.`);
        navigate("/wallet");
        return false;
      }
      try {
        for (const item of cartItems) {
          for (let i = 0; i < item.qty; i++) {
            await apiFetch("/api/orders/buy", {
              method: "POST",
              body: JSON.stringify({ productId: item.product.id }),
            });
          }
        }
        clearCart();
        setCartOpen(false);
        await refreshMe();
        showToast("All items ordered successfully!");
        navigate("/orders");
        return true;
      } catch (e) {
        showToast(e.message || "Checkout failed.");
        return false;
      }
    },
    [cartItems, me, balance, cartTotal, clearCart, refreshMe, showToast]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST", body: "{}" });
      setMe(null);
      setBalance(0);
      showToast("Logged out.");
    } catch (e) {
      showToast(e.message);
    }
  }, [showToast]);

  const value = {
    publicData,
    publicConfig,
    settings: publicData?.settings || {},
    chatbot: publicData?.chatbot || { name: "Qikly Support", intro: "Hi! How can I help you today?" },
    products,
    loadingStore,
    me,
    balance,
    setBalance,
    cartItems,
    cartCount,
    cartTotal,
    wishlist,
    theme,
    toggleTheme,
    cartOpen,
    setCartOpen,
    chatOpen,
    setChatOpen,
    toastMsg,
    showToast,
    refreshStore,
    refreshMe,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleWishlist,
    buySingleProduct,
    checkoutCart,
    logout,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
