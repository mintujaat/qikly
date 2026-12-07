# Qikly Diwali Mega Store (Pure React + Cloudflare R2 + Telegram Bot)

A mobile-first Diwali shopping storefront rebuilt 100% in **React (Vite + React Router)** with **Cloudflare R2** image storage and full **Telegram Bot** admin & group broadcast controls — keeping your existing Firebase Firestore + Razorpay backend intact.

## What's Included
- **100% Pure React Frontend**: Single-page app (`src/`) with zero legacy HTML pages. Every page (Home, Product Detail, Cart Sheet, Orders, Wallet, Transactions, Profile, Refer & Earn, AI Support, Admin) is engineered for iPhone & Android screens with zero horizontal overflow, 2-column mobile product grid, and native-style bottom navigation.
- **Cloudflare R2 Image Storage**: Replaces ImgBB completely. Uses your existing Vercel env vars (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`). Images automatically serve through `/api/media/<key>` with 1-year caching even if `R2_PUBLIC_URL` is not set.
- **Full Telegram Bot Control + Group Alerts**:
  - Add products directly by sending a photo to your Telegram bot (photo auto-uploads to R2!).
  - Manage products (delete, hide/show, edit price, post to group) via commands or inline buttons.
  - Auto-posts live notifications to your Telegram group for new orders, product additions/deletions, signups, Razorpay deposits, withdrawals (with 1-tap Approve/Reject buttons!), and banner updates.
  - Send custom announcements/offers to the Telegram group from either Telegram (`/broadcast`) or the Admin Panel.

## Vercel Environment Variables
Keep your existing Firebase, Razorpay, Gemini, `SESSION_SECRET`, `ADMIN_PASSWORD`, and R2 variables (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`), and add:

- `TELEGRAM_BOT_TOKEN` — Token from `@BotFather`
- `TELEGRAM_ADMIN_IDS` — Your numeric Telegram User ID (send `/myid` to the bot after webhook setup)
- `TELEGRAM_GROUP_ID` — Your Telegram group/channel ID (e.g., `-1001234567890`)
- `SITE_URL` — Your live domain (e.g., `https://qikly.shop`) so Telegram photo alerts resolve cleanly

## Quick Telegram Setup After Deploying to Vercel
1. Open `https://your-domain.com/admin` and login.
2. Go to the **Telegram Bot** tab.
3. Click **Register Webhook** (registers `https://your-domain.com/api/telegram/webhook` automatically).
4. Add your bot to your Telegram group as an **Admin**, then click **Send Test Alert**.

## Telegram Bot Admin Commands
- Send a photo with caption: `/addproduct Title | Price | Category | Description | MRP`
- `/products` — List products with Delete / Hide / Post-to-Group buttons
- `/delproduct <id>` — Delete a product
- `/editprice <id> <newPrice>` — Update product price & notify group
- `/broadcast <message>` — Send an offer/message to the Telegram group (attach a photo if needed)
- `/setbanner Hero Title | Subtitle` — Update Diwali hero banner live
- `/setmarquee Text` — Update top festive announcement ticker live
- `/stats`, `/orders`, `/withdrawals`, `/myid`
