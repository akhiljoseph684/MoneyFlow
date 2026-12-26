# MoneyFlow — Personal Money Management Application

A clean, fast, mobile-first **MERN** stack (MongoDB, Express, React, Node.js + TypeScript) application for tracking personal income and expenses in Indian Rupees (`₹`).

---

## Features

- **Secure JWT Authentication**:
  - Short-lived Access Token (`15m`) stored strictly in **frontend memory** (Redux state, never `localStorage`).
  - Long-lived Refresh Token (`120 days`) stored in an **HttpOnly**, **SameSite**, **Secure** (in production) cookie.
  - **Refresh token rotation** and server-side revocation on logout using SHA-256 hashed tokens in MongoDB.
  - Automatic single-flight silent token refresh via Axios interceptors (with automatic redirect to Login if expired/revoked).
- **Dashboard**:
  - Displays live **Total Balance** (always starts at `₹0`), Total Added, and Total Deducted.
  - Prominent **Add Money** (green `#16A34A`) and **Deduct Money** (red `#DC2626`) action buttons.
  - Bottom-sheet transaction entry on mobile / centered modal on desktop.
  - Recent transactions list (latest 5 entries).
- **Custom Category Management (Settings)**:
  - Create, edit, and delete **Credit** (Add Money) and **Debit** (Deduct Money) categories with **Default Amounts**.
  - Selecting a category automatically fills the amount field (still freely editable).
  - Historical transactions store a `categoryNameSnapshot` and actual amount so editing or deleting categories never alters past records.
- **Transaction History**:
  - Server-side filtering by **Date Range** (`All Time`, `Today`, `Yesterday`, `Last 7 Days`, `Last 30 Days`, `This Month`, `Custom Range`), **Type** (`Credit` / `Debit`), and **Category**.
  - Server-side pagination (`10` transactions per page) with Previous / Next controls.
- **Strict Balance Integrity**:
  - Balance is always calculated from saved transactions in integer paise (no floating-point drift).
  - Prevents any debit or credit deletion that would make the balance negative.
  - Uses **MongoDB ACID transactions** (with per-user write-lock serialization) on replica sets / Atlas, with a safe in-process per-user mutex fallback for standalone local dev MongoDB.

---

## Tech Stack

**Frontend (`frontend/`):** React 18, Vite, TypeScript, Tailwind CSS, React Router DOM, Redux Toolkit, Axios, React Hook Form, Zod, Lucide React

**Backend (`backend/`):** Node.js, Express 4, TypeScript, MongoDB, Mongoose 8, JWT, bcrypt, Cookie Parser, Zod, Helmet, CORS, Rate Limiting

---

## Folder Structure

```text
Personal Money Management/
├── backend/
│   ├── src/
│   │   ├── config/        # Env validation & MongoDB connection
│   │   ├── controllers/   # Express request handlers
│   │   ├── middleware/    # Auth, Zod validation, error & 404 handlers
│   │   ├── models/        # User, Category, Transaction, RefreshToken
│   │   ├── routes/        # Auth, Category, Transaction API routes
│   │   ├── services/      # Business logic & balance aggregation
│   │   ├── types/         # Shared TypeScript interfaces
│   │   ├── utils/         # JWT, cookies, money, date ranges, transactions
│   │   ├── validators/    # Zod request validation schemas
│   │   ├── app.ts         # Express app setup
│   │   └── server.ts      # Server entry point
│   ├── tests/             # End-to-end API integration tests (Vitest + MongoMemoryReplSet)
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── components/    # Reusable UI primitives, Transaction & Category modals
    │   ├── features/      # Zod form validation schemas
    │   ├── layouts/       # AppLayout (desktop sidebar + mobile bottom nav), AuthLayout
    │   ├── pages/         # Login, Register, Dashboard, Transactions, Settings
    │   ├── routes/        # ProtectedRoute & PublicRoute
    │   ├── services/      # Axios instance with refresh interceptor & API modules
    │   ├── store/         # Redux Toolkit store & slices
    │   ├── types/         # TypeScript DTOs
    │   ├── utils/         # INR currency formatter, date helpers, error parser
    │   ├── App.tsx
    │   └── main.tsx
    ├── .env.example
    ├── package.json
    └── vite.config.ts
```

---

## Setup Instructions

### Prerequisites

- **Node.js** `>= 18`
- **MongoDB** (local replica set, standalone local MongoDB, or [MongoDB Atlas](https://www.mongodb.com/atlas) — recommended for native ACID transactions)

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Update `backend/.env` with your MongoDB URI and strong random secrets:

```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/personal-money-management
JWT_ACCESS_SECRET=<generate-64-char-random-secret>
JWT_REFRESH_SECRET=<generate-another-64-char-random-secret>
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY_DAYS=120
CORS_ORIGIN=http://localhost:5173
COOKIE_SAMESITE=lax
```

Generate secrets quickly with Node:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Start the backend dev server:

```bash
npm run dev
```

API runs at `http://localhost:5000`.

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`. Vite automatically proxies `/api` requests to `http://localhost:5000`, so HttpOnly cookies work seamlessly during local development.

---

## API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new account (returns access token + sets 120d HttpOnly refresh cookie) |
| `POST` | `/api/auth/login` | Public | Sign in (returns access token + sets 120d HttpOnly refresh cookie) |
| `POST` | `/api/auth/refresh` | Cookie | Rotate refresh token & issue new access token |
| `POST` | `/api/auth/logout` | Cookie | Revoke refresh token in DB & clear cookie |
| `GET` | `/api/auth/me` | Bearer | Get authenticated user's profile |

### Categories (`/api/categories`)

All routes require `Authorization: Bearer <accessToken>` and are scoped to the logged-in user.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/categories` | Create a Credit or Debit category with default amount |
| `GET` | `/api/categories` | List user categories (optional `?type=CREDIT\|DEBIT`) |
| `PUT` | `/api/categories/:id` | Update category name, default amount, or type |
| `DELETE` | `/api/categories/:id` | Delete a category (historical transactions remain intact) |

### Transactions (`/api/transactions`)

All routes require `Authorization: Bearer <accessToken>` and are scoped to the logged-in user.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/transactions` | Add or deduct money (enforces category ownership, type match, and non-negative balance) |
| `GET` | `/api/transactions` | Paginated history (`page`, `limit`, `type`, `categoryId`, `dateFilter`, `startDate`, `endDate`, `tzOffset`) |
| `GET` | `/api/transactions/summary` | Returns live `balance`, `totalCredit`, `totalDebit`, `transactionCount` |
| `GET` | `/api/transactions/:id` | Get a single transaction owned by the user |
| `DELETE` | `/api/transactions/:id` | Delete a transaction (blocked if deleting a credit would make balance negative) |

---

## Scripts

### Backend (`backend/`)
- `npm run dev` — Start development server with hot reload (`tsx watch`)
- `npm run typecheck` — Type-check TypeScript without emitting
- `npm run build` — Compile TypeScript to `dist/`
- `npm start` — Run compiled production server
- `npm test` — Run end-to-end integration test suite (Vitest + in-memory MongoDB replica set)

### Frontend (`frontend/`)
- `npm run dev` — Start Vite dev server
- `npm run typecheck` — Type-check TypeScript
- `npm run build` — Build production bundle to `dist/`
- `npm run preview` — Preview production build locally

---

## Production Deployment Checklist

- Set `NODE_ENV=production` so refresh cookies are sent with `Secure: true`.
- Use **MongoDB Atlas** or a MongoDB replica set so multi-document ACID transactions are always active.
- Set `CORS_ORIGIN` to your exact frontend HTTPS origin.
- If frontend and backend are deployed on **different domains**, set `COOKIE_SAMESITE=none` and configure `VITE_API_URL=https://api.yourdomain.com/api` on the frontend.
- Keep `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` unique, high-entropy, and stored in your host's secret manager.
