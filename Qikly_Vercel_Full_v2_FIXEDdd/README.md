# Qikly Shop — Pure React + Supabase + Cloudflare R2 + Telegram Bot

A clean, modern, mobile-first shopping website built 100% in **React (Vite)** with **Supabase (PostgreSQL)**, **Google Sign-In**, **Cloudflare R2** image storage, **Razorpay** wallet top-ups, and full **Telegram Bot** admin + group broadcast control.

## Setup Before Deploying to Vercel
1. **Run Database Schema in Supabase**: Open your Supabase Dashboard → **SQL Editor** → paste and run `supabase/schema.sql`.
2. **Environment Variables (Vercel)**:
   - Already set: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_AUTH_CALLBACK_URL`, `GOOGLE_CLIENT_ID`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ADMIN_PASSWORD`, `SESSION_SECRET`.
   - Add for Telegram Bot: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_IDS`, `TELEGRAM_GROUP_ID`, `SITE_URL`.
3. **Admin Panel Access**: All public Admin buttons are hidden. Open `https://your-domain.com/admin` directly in your browser to manage products, upload R2 images, and click **Register Webhook** in the **Telegram Bot** tab.
