# Pizza Palace - Oasis Infobyte, Web Development, Level 3

Full-stack pizza delivery app: React + Node/Express + MongoDB.

## Task checklist
| Requirement | Where |
|---|---|
| Full stack with React, MongoDB, Node.js | `client/` and `server/` |
| User login and Admin login | `/login`, `/admin/login` (separate endpoints) |
| Registration, authorization (JWT, roles) | `server/routes/auth.js`, `server/middleware/auth.js` |
| Email verification | `POST /api/auth/verify-email` |
| Forgot / reset password | `POST /api/auth/forgot-password`, `/reset-password` |
| Pizza varieties + custom pizza (5 bases, 5 sauces, 5 cheeses, veggies, meats) | `/` and `/build` |
| Razorpay payment (test mode) | `server/routes/orders.js`, `client/src/pages/Cart.jsx` |
| Inventory updates after each order | `/api/orders/verify` |
| Low-stock email to admin | `server/utils/stock.js` |
| Admin dashboard: orders, status, inventory | `/admin` |
| User sees live order status | `/orders` (refreshes every 5 s) |

## Run it
Needs Node 18+ and MongoDB (local or Atlas).

```bash
# 1. API
cd server
npm install
cp .env.example .env      # edit MONGO_URI and JWT_SECRET
npm run seed              # sample data + admin and test user
npm run dev               # http://localhost:5000

# 2. Client (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

Seeded logins: admin `admin@pizza.com` / `admin123`, user `user@pizza.com` / `user123`.
Change these before putting anything online.

## Demo mode vs real services
- **No SMTP set:** emails print in the server terminal (verification and reset links included).
- **No Razorpay keys:** checkout uses a mock payment so the whole flow still works.
- **With Razorpay test keys in `.env`:** the real checkout opens. Test UPI id: `success@razorpay`.
  Test cards are listed in Razorpay's docs.
- **Gmail SMTP:** use an App Password, not your normal password.

## How it works (short)
- Prices and stock are always calculated on the server, never taken from the browser.
- Verification and reset tokens are random, emailed raw, stored only as SHA-256 hashes, and expire.
- Payment is confirmed by checking Razorpay's HMAC signature before stock is deducted.
- When an ingredient falls below its threshold, admins get one email; the alert re-arms after restock.

## API summary
Auth: `POST /api/auth/register | verify-email | login | admin-login | forgot-password | reset-password`, `GET /api/auth/me`
Menu: `GET /api/menu/pizzas`, `GET /api/menu/ingredients`
Orders (user): `POST /api/orders/checkout`, `POST /api/orders/verify`, `GET /api/orders/mine`
Admin: `GET /api/admin/stats | orders | inventory`, `PATCH /api/admin/orders/:id/status`, `POST/PUT/DELETE /api/admin/inventory`

## Ideas to extend
Rate limiting on auth routes, WebSockets instead of polling, admin CRUD for ready-made pizzas, order cancellation.
