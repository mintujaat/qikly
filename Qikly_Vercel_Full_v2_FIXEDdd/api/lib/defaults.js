const defaults = {
  settings: {
    siteName: "Qikly Shop",
    tagline: "Smart Indian Online Shopping • Curated Quality & Fast Delivery",
    logoText: "Q",
    faviconUrl: "",
    supportEmail: "support@qikly.shop",
    supportPhone: "+91 98765 43210",
    storeAddress: "Sector 18, Gurugram, Haryana 122015, India",
    currency: "INR",
    gstPercent: 18,
    taxIncluded: true,
    shippingCharge: 49,
    expressShippingCharge: 99,
    freeShippingThreshold: 499,
    codEnabled: true,
    razorpayEnabled: true,
    upiEnabled: true,
    maintenanceMode: false,
    serviceablePincodes: "",
    marqueeText:
      "⚡ Free Express Delivery above ₹499 • Use code WELCOME10 for 10% OFF • Cash on Delivery & UPI Available •",
    about:
      "Qikly Shop is a modern Indian e-commerce destination built to bring curated electronics, fashion, home essentials, and lifestyle gear straight to your doorstep with transparent pricing, verified reviews, and fast nationwide shipping.",
    privacy:
      "We collect only the account, delivery address, and order details needed to process your purchases and provide customer support. All online payments are handled securely by Razorpay; we never store card numbers or CVVs.",
    terms:
      "All orders placed on Qikly Shop are subject to stock availability and payment verification. Prices include applicable GST unless stated otherwise.",
    refund:
      "Eligible items can be returned within 7 days of delivery in unused condition with original packaging. Approved refunds are processed within 5–7 business days to your original payment method or bank account.",
    shippingPolicy:
      "Orders are dispatched within 24–48 business hours. Standard delivery takes 3–5 business days across India, and Express delivery takes 1–2 business days in metro cities. Shipping is free on orders above ₹499.",
    faqs: [
      {
        q: "How long does delivery take?",
        a: "Standard shipping takes 3–5 business days across India. Express shipping delivers in 1–2 business days in major cities.",
      },
      {
        q: "Is Cash on Delivery (COD) available?",
        a: "Yes! COD is available across serviceable Indian pincodes along with UPI, Credit/Debit Cards, and Net Banking via Razorpay.",
      },
      {
        q: "How do I return or replace an item?",
        a: "Open My Orders → Order Details and click Request Return within 7 days of delivery. Our team reviews and schedules pickup.",
      },
      {
        q: "Are prices inclusive of GST?",
        a: "Yes, all listed prices are inclusive of applicable GST and you can download a GST invoice from Order Details.",
      },
    ],
    socialLinks: {
      instagram: "https://instagram.com",
      youtube: "https://youtube.com",
      telegram: "https://t.me",
      twitter: "https://x.com",
    },
    seo: {
      title: "Qikly Shop — Modern Indian E-Commerce Store",
      description:
        "Shop curated electronics, fashion, home decor & lifestyle essentials across India with UPI, Cards, and COD.",
    },
  },
  banners: [
    {
      id: "hero-1",
      badge: "NEW SEASON COLLECTION",
      title: "Upgrade Your Everyday Tech & Lifestyle",
      subtitle:
        "Curated electronics, smart wearables, and home essentials with flat 10% off on your first order using code WELCOME10.",
      ctaText: "Shop All Products",
      ctaLink: "/products",
      imageUrl:
        "https://images.unsplash.com/photo-1607082348824-0a96f2a8b2f3?auto=format&fit=crop&w=1200&q=80",
      active: true,
    },
    {
      id: "hero-2",
      badge: "AUDIO & WEARABLES",
      title: "Crystal Clear Sound. All-Day Battery.",
      subtitle:
        "Explore ANC earbuds, AMOLED smartwatches, and desk accessories backed by fast express shipping.",
      ctaText: "Explore Electronics",
      ctaLink: "/products?category=Electronics",
      imageUrl:
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80",
      active: true,
    },
  ],
  chatbot: {
    name: "Qikly Shopping Assistant",
    topic:
      "Answer questions about products, variants, prices, coupons, shipping, COD, Razorpay payments, order tracking, and returns.",
    intro:
      "Hi! Main Qikly Support hoon. Products, offers, delivery pincode, payment ya order tracking ke baare mein pooch sakte ho.",
    prompt:
      "Be warm, concise, helpful and factual. Reply in Hindi/Hinglish unless the user writes in another language. Never fabricate order statuses.",
  },
  telegram: {
    notifyOrders: true,
    notifyProducts: true,
    notifySignups: true,
    notifyDeposits: true,
    notifySettings: true,
    groupIdOverride: "",
  },
};

const defaultCategories = [
  {
    id: "cat-electronics",
    name: "Electronics",
    slug: "electronics",
    parentId: "",
    imageUrl:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
    description: "Earbuds, smartwatches, speakers & daily tech",
    sortOrder: 1,
    active: true,
  },
  {
    id: "cat-fashion",
    name: "Fashion",
    slug: "fashion",
    parentId: "",
    imageUrl:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80",
    description: "Backpacks, apparel, watches & travel gear",
    sortOrder: 2,
    active: true,
  },
  {
    id: "cat-home",
    name: "Home & Living",
    slug: "home",
    parentId: "",
    imageUrl:
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=600&q=80",
    description: "Lamps, desk setups, kitchen & decor",
    sortOrder: 3,
    active: true,
  },
  {
    id: "cat-beauty",
    name: "Beauty & Care",
    slug: "beauty",
    parentId: "",
    imageUrl:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80",
    description: "Skincare, grooming & wellness essentials",
    sortOrder: 4,
    active: true,
  },
];

const defaultProducts = [
  {
    id: "prod-anc-earbuds",
    title: "Qikly Pro ANC Wireless Earbuds (40H Playtime)",
    slug: "qikly-pro-anc-earbuds",
    sku: "QK-AUD-101",
    brand: "Qikly Audio",
    category: "Electronics",
    subcategory: "Audio",
    badge: "BESTSELLER",
    amount: 1299,
    mrp: 2999,
    stock: 32,
    lowStockThreshold: 5,
    deliveryText: "Free Express Delivery • 2–4 Days",
    imageUrl:
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?auto=format&fit=crop&w=900&q=80",
    ],
    description:
      "Active Noise Cancellation up to 32dB, 11mm dynamic bass drivers, quad-mic ENC calling, and Type-C fast charging giving 10 hours playback in just 10 minutes.",
    highlights: [
      "32dB Active Noise Cancellation",
      "40 Hours Total Battery with Case",
      "IPX5 Sweat & Splash Resistant",
      "Bluetooth 5.3 + Low Latency Gaming Mode",
    ],
    specifications: [
      { key: "Driver Size", value: "11mm Titanium" },
      { key: "Bluetooth", value: "v5.3 (10m range)" },
      { key: "Charging Port", value: "USB Type-C" },
      { key: "Warranty", value: "1 Year Brand Warranty" },
    ],
    variants: {
      sizes: ["Standard"],
      colors: ["Midnight Black", "Pearl White", "Cobalt Blue"],
    },
    isFeatured: true,
    isTrending: true,
    isBestseller: true,
    isNewArrival: false,
    avgRating: 4.7,
    reviewCount: 128,
    active: true,
    sortOrder: 1,
  },
  {
    id: "prod-smartwatch-amoled",
    title: "Pulse Ultra AMOLED Bluetooth Calling Smart Watch",
    slug: "pulse-ultra-amoled-smartwatch",
    sku: "QK-WTC-204",
    brand: "PulseTech",
    category: "Electronics",
    subcategory: "Wearables",
    badge: "55% OFF",
    amount: 1899,
    mrp: 4299,
    stock: 18,
    lowStockThreshold: 5,
    deliveryText: "Free Express Delivery • 2–4 Days",
    imageUrl:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80",
    ],
    description:
      "1.43-inch Always-On AMOLED display with 60Hz refresh rate, single-chip Bluetooth calling, SpO2 & heart rate tracking, and 7-day battery backup.",
    highlights: [
      "1.43\" 60Hz Always-On AMOLED Display",
      "HD Bluetooth Calling & Voice Assistant",
      "100+ Sports Modes & IP68 Waterproof",
      "7 Days Typical Battery Life",
    ],
    specifications: [
      { key: "Display", value: "1.43\" AMOLED (466x466)" },
      { key: "Water Resistance", value: "IP68" },
      { key: "Strap Width", value: "22mm Interchangeable" },
      { key: "Compatibility", value: "Android & iOS" },
    ],
    variants: {
      sizes: ["42mm", "46mm"],
      colors: ["Obsidian Black", "Silver Mist", "Rose Gold"],
    },
    isFeatured: true,
    isTrending: true,
    isBestseller: true,
    isNewArrival: true,
    avgRating: 4.6,
    reviewCount: 94,
    active: true,
    sortOrder: 2,
  },
  {
    id: "prod-desk-lamp",
    title: "Lumina Minimalist Rechargeable LED Desk Lamp",
    slug: "lumina-led-desk-lamp",
    sku: "QK-HOM-302",
    brand: "Lumina Home",
    category: "Home & Living",
    subcategory: "Lighting",
    badge: "TRENDING",
    amount: 699,
    mrp: 1499,
    stock: 44,
    lowStockThreshold: 8,
    deliveryText: "Dispatch in 24 Hours",
    imageUrl:
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=80",
    ],
    description:
      "Eye-care flicker-free LED desk lamp with touch brightness dimming, 3 color temperatures (Warm, Neutral, Cool), and built-in 2000mAh rechargeable battery.",
    highlights: [
      "3 Color Modes + Stepless Touch Dimmer",
      "Flicker-Free Eye Protection",
      "USB-C Rechargeable (Up to 12H)",
    ],
    specifications: [
      { key: "Material", value: "Anodized Aluminum + ABS" },
      { key: "Battery", value: "2000mAh Lithium" },
      { key: "Power", value: "5W LED" },
    ],
    variants: {
      sizes: ["Standard"],
      colors: ["Matte Black", "Warm Gold", "Ivory"],
    },
    isFeatured: true,
    isTrending: true,
    isBestseller: false,
    isNewArrival: true,
    avgRating: 4.5,
    reviewCount: 41,
    active: true,
    sortOrder: 3,
  },
  {
    id: "prod-urban-backpack",
    title: "Nomad Water-Resistant 16\" Laptop Backpack (28L)",
    slug: "nomad-laptop-backpack-28l",
    sku: "QK-FSH-408",
    brand: "Nomad Gear",
    category: "Fashion",
    subcategory: "Bags",
    badge: "NEW ARRIVAL",
    amount: 999,
    mrp: 2199,
    stock: 27,
    lowStockThreshold: 5,
    deliveryText: "Free Express Delivery • 2–4 Days",
    imageUrl:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
    ],
    description:
      "Ergonomic 28L travel and office backpack with padded 16-inch laptop sleeve, water-repellent Oxford fabric, luggage strap, and external USB charging pass-through.",
    highlights: [
      "Fits up to 16-inch MacBook / Laptop",
      "Water-Resistant Ripstop Fabric",
      "Hidden Anti-Theft Back Pocket",
      "External USB Charging Port",
    ],
    specifications: [
      { key: "Capacity", value: "28 Liters" },
      { key: "Fabric", value: "Water-Repellent Oxford" },
      { key: "Weight", value: "680 grams" },
    ],
    variants: {
      sizes: ["28L"],
      colors: ["Charcoal Grey", "Jet Black", "Navy Blue"],
    },
    isFeatured: true,
    isTrending: false,
    isBestseller: true,
    isNewArrival: true,
    avgRating: 4.8,
    reviewCount: 67,
    active: true,
    sortOrder: 4,
  },
  {
    id: "prod-studio-headphones",
    title: "Aura Studio Over-Ear Bluetooth Headphones",
    slug: "aura-studio-headphones",
    sku: "QK-AUD-118",
    brand: "Qikly Audio",
    category: "Electronics",
    subcategory: "Audio",
    badge: "TOP RATED",
    amount: 2499,
    mrp: 4999,
    stock: 14,
    lowStockThreshold: 5,
    deliveryText: "Free Express Delivery • 2–4 Days",
    imageUrl:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
    ],
    description:
      "Memory foam earcups, 40mm Hi-Res drivers, dual-device pairing, and 50 hours wireless playback plus AUX wired mode.",
    highlights: [
      "50 Hours Wireless Playback",
      "Plush Memory Foam Cushions",
      "Foldable Travel Design",
    ],
    specifications: [
      { key: "Driver", value: "40mm Dynamic" },
      { key: "Battery", value: "50 Hours" },
    ],
    variants: {
      sizes: ["One Size"],
      colors: ["Matte Black", "Sandstone"],
    },
    isFeatured: false,
    isTrending: true,
    isBestseller: false,
    isNewArrival: true,
    avgRating: 4.7,
    reviewCount: 53,
    active: true,
    sortOrder: 5,
  },
  {
    id: "prod-skincare-kit",
    title: "GlowHydra Vitamin C + Hyaluronic Daily Care Kit",
    slug: "glowhydra-daily-care-kit",
    sku: "QK-BTY-501",
    brand: "GlowHydra",
    category: "Beauty & Care",
    subcategory: "Skincare",
    badge: "COMBO DEAL",
    amount: 599,
    mrp: 1199,
    stock: 4,
    lowStockThreshold: 5,
    deliveryText: "Free Express Delivery • 2–4 Days",
    imageUrl:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80",
    gallery: [
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80",
    ],
    description:
      "Dermatologically tested 3-step daily skincare combo: gentle cleanser, 10% Vitamin C serum, and lightweight oil-free moisturizer.",
    highlights: [
      "Paraben & Sulfate Free",
      "Suitable for All Skin Types",
      "Includes 3 Full-Size Essentials",
    ],
    specifications: [
      { key: "Net Volume", value: "100ml + 30ml + 50g" },
      { key: "Shelf Life", value: "24 Months" },
    ],
    variants: {
      sizes: ["Standard Pack"],
      colors: ["Natural"],
    },
    isFeatured: false,
    isTrending: false,
    isBestseller: true,
    isNewArrival: false,
    avgRating: 4.4,
    reviewCount: 29,
    active: true,
    sortOrder: 6,
  },
];

const defaultCoupons = [
  {
    code: "WELCOME10",
    type: "percent",
    value: 10,
    minCart: 499,
    maxDiscount: 500,
    usageLimit: 0,
    usedCount: 0,
    perUserLimit: 1,
    firstOrderOnly: false,
    active: true,
  },
  {
    code: "FLAT150",
    type: "fixed",
    value: 150,
    minCart: 1200,
    maxDiscount: 150,
    usageLimit: 0,
    usedCount: 0,
    perUserLimit: 3,
    firstOrderOnly: false,
    active: true,
  },
];

module.exports = { defaults, defaultCategories, defaultProducts, defaultCoupons };
