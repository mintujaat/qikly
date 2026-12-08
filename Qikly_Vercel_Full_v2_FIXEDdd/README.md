# VEXION OTT Master — Netflix-Style Streaming Platform

Complete React + Express + Supabase + Private Cloudflare R2 + HLS Adaptive Streaming + Razorpay Self-Serve Pass + Telegram Bot + PWA platform with **zero customer login/signup** (device-side `localStorage` for My List, Continue Watching, Preferences, and 2-strike local Admin lockout).

## Setup
1. Run `supabase/schema.sql` in your **Supabase SQL Editor**.
2. Set your existing Vercel env vars (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_IDS`, `TELEGRAM_GROUP_ID`, `SITE_URL`).
3. Add CORS (`PUT`, `GET`, `HEAD`) to your Cloudflare R2 bucket for direct browser large-video uploads.
4. Open `/admin` directly (note: 2 wrong passwords will permanently lock that browser via `localStorage`).
