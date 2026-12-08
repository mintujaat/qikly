# VEXION Stream Pro — React + Supabase + Cloudflare R2 + Razorpay + Telegram

## 1. Supabase Setup
Run `supabase/schema.sql` in your **Supabase SQL Editor**.

## 2. Cloudflare R2 CORS (Important for Direct Browser Video Upload)
In your Cloudflare Dashboard → **R2 → Bucket → Settings → CORS Policy**, add:
```json
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```
Keep your R2 bucket **Private** (`r2.dev` Public Access OFF). Videos play via 15-minute Private Signed URLs!

## 3. Vercel Environment Variables
Reuse your exact existing env vars (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_IDS`, `TELEGRAM_GROUP_ID`, `SITE_URL`).

## 4. Admin Access
Open `https://your-domain.com/admin` directly (no public admin button is shown on the site).
