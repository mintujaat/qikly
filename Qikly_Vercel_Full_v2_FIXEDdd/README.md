# Qikly Shop — Complete E-Commerce Platform

Production-ready, mobile-first React + Express + Supabase + Cloudflare R2 + Razorpay + Google Sign-In + Telegram Bot e-commerce platform.

## 1. Database Setup (Supabase)
1. Open your Supabase project → **SQL Editor**.
2. Paste the entire contents of `supabase/schema.sql` and click **Run**.

## 2. Environment Variables (Vercel)
Ensure these are set in Vercel Project Settings → Environment Variables:
- **Supabase**: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_AUTH_CALLBACK_URL`
- **Google Sign-In**: `GOOGLE_CLIENT_ID`
- **Razorpay**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- **Cloudflare R2**: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (optional: `R2_PUBLIC_URL`)
- **Security & Admin**: `SESSION_SECRET`, `ADMIN_PASSWORD`
- **Telegram Bot**: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_IDS`, `TELEGRAM_GROUP_ID`, `SITE_URL`
- **AI Support**: `GEMINI_API_KEY`

## 3. Admin Dashboard Access
- All public Admin links are hidden from customers.
- Open `https://your-domain.com/admin` directly and login with `ADMIN_PASSWORD`.
- Go to the **Telegram Bot** tab and click **Register Webhook** once.
