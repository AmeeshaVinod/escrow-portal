# Milestone Escrow & Split-Settlement Portal

A B2B escrow app: clients fund milestones into escrow, then release them, and the money splits atomically between a primary vendor, an optional sub-vendor, and a 2.5% platform fee.

**Stack:** MongoDB (Mongoose), Express, React (Vite), Redux Toolkit, Node.js

## Prerequisites
- Node.js 18+
- A MongoDB **replica set** (transactions require one). A free MongoDB Atlas cluster works.

## Setup
```bash
# backend
cd server
npm install
cp .env.example .env     # on Windows: copy .env.example .env
# fill in MONGO_URI, JWT_SECRET, WEBHOOK_SECRET
npm run seed
npm run dev              # http://localhost:5000

# frontend (new terminal)
cd client
npm install
npm run dev              # http://localhost:5173
```

## Demo accounts (after `npm run seed`, password `password123`)
client1@demo.com, client2@demo.com, vendor1@demo.com, vendor2@demo.com, vendor3@demo.com

## Concurrency test
With the server running and the DB seeded:
```bash
cd server
node scripts/test-concurrency.js
```
Fires 10 simultaneous release requests at one FUNDED milestone and asserts exactly one 200, nine 409s, and exactly one payout per vendor.

## Money rules
All amounts are integer paise. Release: fee = floor(2.5%), sub-vendor = floor(net x percent), primary vendor gets the remainder, so fee + payouts equal the milestone amount exactly.

## API (all under `/api`, JWT as `Authorization: Bearer <token>` unless noted)
| Method | Path | Who | Description |
|---|---|---|---|
| POST | /auth/register | public | name, email, password, role (CLIENT/VENDOR) |
| POST | /auth/login | public | returns user + token |
| GET | /auth/me | any | current user |
| GET | /users/vendors | any | list vendors |
| POST | /contracts | CLIENT | title, vendorId, optional subVendorId + subVendorPercent (1-40), 1-3 milestones (amount in paise) |
| GET | /contracts | any | own contracts |
| GET | /contracts/:id | participant | contract detail |
| POST | /milestones/:id/fund | CLIENT | PENDING -> FUNDED, moves available to locked |
| POST | /milestones/:id/release | CLIENT | FUNDED -> RELEASED, split settlement. 409 if not FUNDED |
| POST | /milestones/:id/refund | CLIENT or VENDOR | FUNDED -> REFUNDED, locked back to available |
| GET | /wallet | any | availableBalance, lockedBalance |
| GET | /ledger | any | query: page, limit, type, from, to, contractId |
| POST | /webhooks/deposit | header `x-webhook-secret` | body: email, amount (paise), bankReferenceId. Replays return 200 without double credit |

Errors: `{ "message": "...", "details": [...] }` with status 400 (validation), 401, 403, 404, 409 (state conflict).