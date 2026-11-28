# ANVAYA — The intelligence behind every exchange
B2B surplus / dead-stock marketplace. React + TS + Tailwind (client), Node/Express (server), Supabase (Postgres, Auth, Storage), Razorpay.

## Setup
1. Create a Supabase project. Run `supabase/schema.sql` in the SQL editor.
2. `cd server && cp .env.example .env` (fill in keys) `&& npm i && npm start`  (port 4000)
3. `cd client && cp .env.example .env` (fill in keys) `&& npm i && npm run dev`
4. Make yourself admin: in Supabase SQL run `update profiles set role='admin' where email='you@x.com';`
5. **Payments are MANUAL by default** (`PAYMENT_MODE=manual` in server/.env): buyer pays your UPI QR, submits the UTR, you approve it in Admin > Payments to verify. If you ran an older schema.sql, also run `supabase/migration_manual_payments.sql`. To switch Razorpay back on set `PAYMENT_MODE=razorpay`.
6. (Only for Razorpay mode) use TEST keys. Webhook URL: `https://<server>/api/webhook/razorpay`, event `payment.captured`, set `RAZORPAY_WEBHOOK_SECRET`.
   Without keys, checkout shows a "payments not configured" error (no fake payments).

## Business rules (server/commission.js, server/index.js)
- Buyer pays subtotal + commission. Seller amount is untouched.
- qty < threshold (default 50) -> 5%; qty >= threshold -> 2%. Threshold/rates/GST/delivery live in `platform_settings` (admin editable); a product may override its own bulk threshold.
- Everything is computed on the server; the order stores the rates used.
- Stock is decremented atomically in SQL (`finalize_order`), idempotent for verify + webhook.

## Not included yet (next stages)
Seller verification, saved products, enquiries, refunds UI, GST invoice PDF, shipping-update history, listing preview, React-Hook-Form/Zod, email notifications, separate product_images/commissions tables.
