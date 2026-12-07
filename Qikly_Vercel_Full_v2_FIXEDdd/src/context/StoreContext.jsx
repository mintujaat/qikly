import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";

const StoreContext = createContext(null);

const CART_KEY = "qikly_master_cart_v1";
const WISH_KEY = "qikly_master_wish_v1";
const RECENT_KEY = "qikly_master_recent_v1";
const SEARCH_KEY = "qikly_master_searches_v1";
const THEME_KEY = "qikly_master_theme_v1";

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
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [searchHistory, setSearchHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SEARCH_KEY) || "[]");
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
    const t = setTimeout(() => setToastMsg(""), 3000);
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

  useEffect(() => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed));
  }, [recentlyViewed]);

  useEffect(() => {
    localStorage.setItem(SEARCH_KEY, JSON.stringify(searchHistory));
  }, [searchHistory]);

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
        document.title = data.settings.seo?.title || `${data.settings.siteName} — Online Store`;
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
      if (res.authenticated && res.user) {
        setMe(res.user);
        // Merge guest cart with server cart
        try {
          const [serverCartRes, serverWishRes] = await Promise.all([
            apiFetch("/api/cart"),
            apiFetch("/api/wishlist"),
          ]);
          const serverCart = serverCartRes.items || [];
          setCart((guestCart) => {
            const merged = [...serverCart];
            guestCart.forEach((g) => {
              const idx = merged.findIndex(
                (m) => m.productId === g.productId && m.size === (g.size || "") && m.color === (g.color || "")
              );
              if (idx >= 0) merged[idx] = { ...merged[idx], qty: Math.min(20, Math.max(merged[idx].qty, g.qty)) };
              else merged.push(g);
            });
            apiFetch("/api/cart", { method: "PUT", body: JSON.stringify({ items: merged }) }).catch(() => {});
            return merged;
          });
          setWishlist((guestWish) => {
            const mergedWish = Array.from(new Set([...(serverWishRes.items || []), ...guestWish]));
            return mergedWish;
          });
        } catch {}
      } else {
        setMe(null);
      }
    } catch {
      setMe(null);
    }
  }, []);

  useEffect(() => {
    refreshStore();
    refreshMe();
  }, [refreshStore, refreshMe]);

  const products = useMemo(() => publicData?.products || [], [publicData]);
  const categories = useMemo(() => publicData?.categories || [], [publicData]);
  const banners = useMemo(() => publicData?.banners || [], [publicData]);
  const settings = useMemo(() => publicData?.settings || {}, [publicData]);

  const syncCartToServer = useCallback(
    (nextCart) => {
      if (me) {
        apiFetch("/api/cart", { method: "PUT", body: JSON.stringify({ items: nextCart }) }).catch(() => {});
      }
    },
    [me]
  );

  const addToCart = useCallback(
    (product, opts = {}) => {
      const pid = typeof product === "string" ? product : product.id;
      const prodObj = products.find((p) => p.id === pid) || (typeof product === "object" ? product : null);
      if (prodObj && prodObj.stock <= 0) {
        showToast("This product is currently out of stock.");
        return false;
      }
      const size = opts.size || prodObj?.variants?.sizes?.[0] || "";
      const color = opts.color || prodObj?.variants?.colors?.[0] || "";
      const addQty = Math.max(1, Number(opts.qty || 1));

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === pid && (i.size || "") === size && (i.color || "") === color
        );
        let next;
        if (idx >= 0) {
          const maxAllowed = prodObj ? Math.min(20, prodObj.stock) : 20;
          next = [...prev];
          next[idx] = { ...next[idx], qty: Math.min(maxAllowed, next[idx].qty + addQty) };
        } else {
          next = [...prev, { productId: pid, size, color, qty: addQty }];
        }
        syncCartToServer(next);
        return next;
      });
      showToast("Added to shopping bag");
      return true;
    },
    [products, syncCartToServer, showToast]
  );

  const updateCartQty = useCallback(
    (productId, size, color, delta) => {
      const prodObj = products.find((p) => p.id === productId);
      setCart((prev) => {
        const next = prev
          .map((item) => {
            if (item.productId === productId && (item.size || "") === (size || "") && (item.color || "") === (color || "")) {
              const maxAllowed = prodObj ? Math.min(20, prodObj.stock) : 20;
              return { ...item, qty: Math.min(maxAllowed, item.qty + delta) };
            }
            return item;
          })
          .filter((item) => item.qty > 0);
        syncCartToServer(next);
        return next;
      });
    },
    [products, syncCartToServer]
  );

  const removeFromCart = useCallback(
    (productId, size = "", color = "") => {
      setCart((prev) => {
        const next = prev.filter(
          (i) => !(i.productId === productId && (i.size || "") === size && (i.color || "") === color)
        );
        syncCartToServer(next);
        return next;
      });
    },
    [syncCartToServer]
  );

  const clearCart = useCallback(() => {
    setCart([]);
    syncCartToServer([]);
  }, [syncCartToServer]);

  const toggleWishlist = useCallback(
    (productId) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? "Removed from wishlist" : "Saved to wishlist");
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
      if (me) {
        apiFetch("/api/wishlist/toggle", { method: "POST", body: JSON.stringify({ productId }) }).catch(() => {});
      }
    },
    [me, showToast]
  );

  const trackViewed = useCallback((productId) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 10));
  }, []);

  const recordSearch = useCallback((term) => {
    const t = String(term || "").trim();
    if (!t) return;
    setSearchHistory((prev) => [t, ...prev.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8));
  }, []);

  const clearSearchHistory = useCallback(() => setSearchHistory([]), []);

  const cartItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return product ? { ...item, product } : null;
      })
      .filter(Boolean);
  }, [cart, products]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.qty || 1), 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.product.amount) * Number(item.qty), 0),
    [cartItems]
  );

  const logout = useCallback(async () => {
    await apiFetch("/api/auth/logout", { method: "POST", body: "{}" }).catch(() => {});
    setMe(null);
    showToast("Logged out.");
  }, [showToast]);

  const value = {
    publicData,
    publicConfig,
    settings,
    banners,
    categories,
    products,
    chatbot: publicData?.chatbot || { name: "Qikly Support", intro: "Hi! How can I help?" },
    loadingStore,
    me,
    cart,
    cartItems,
    cartCount,
    cartSubtotal,
    wishlist,
    recentlyViewed,
    searchHistory,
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
    trackViewed,
    recordSearch,
    clearSearchHistory,
    logout,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
