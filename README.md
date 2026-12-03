# 📚 LibraryHub — Full-Stack Library Management System (Capstone)

**LibraryHub** is a full-stack community Library Management System built with **NestJS**, **Prisma ORM**, **PostgreSQL (Supabase)**, and **React (Vite)**. It enables patrons to browse and search the catalog, build a persistent reading list, request book loans, reserve quiet study spaces without double-booking conflicts, and publish star ratings & book reviews—while empowering librarians with role-protected administrative tools for circulation, returns, automatic overdue fine calculation, and space management.

---

## 🌍 UN Sustainable Development Goals (SDG) Alignment

- **SDG 4 — Quality Education:** Expands equitable, organized access to books, peer-reviewed reading recommendations (via community star ratings), and quiet study spaces for students and lifelong learners.
- **SDG 10 — Reduced Inequalities:** Provides free, transparent reservation workflows and conflict-free study room scheduling so every community member has fair access to shared educational resources.

---

## 🌐 Live Deployed URLs

> Update the URLs below once connected to your Render and Vercel deployments (see [DEPLOYMENT.md](./DEPLOYMENT.md) for the exact one-click steps).

| Service | Platform | Live URL |
| :--- | :--- | :--- |
| **Frontend (React / Vite)** | Vercel | `https://library-management-system-client.vercel.app` *(update after Vercel deploy)* |
| **Backend API (NestJS)** | Render | `https://library-management-api.onrender.com` *(update after Render deploy)* |
| **API Health Check** | Render | `https://library-management-api.onrender.com/health` |
| **Database (PostgreSQL)** | Supabase | Hosted PostgreSQL (IPv4 Pooler) |

---

## ✨ Features

### Core Library Workflows (Weeks 1–5)
- **Catalog Browsing, Search & Filtering:** Responsive book grid with debounced live search (title/author), genre filter dropdown, client-side sorting (title/author A–Z), skeleton loaders, and detailed book pages.
- **Authentication & Role-Based Access Control (RBAC):** JWT authentication (`/auth/register`, `/auth/login`) with `bcrypt` password hashing, rate-limited login (`@nestjs/throttler`), `JwtAuthGuard`, and `RolesGuard` distinguishing `PATRON` and `LIBRARIAN` accounts.
- **Persistent Reading List + Guest-to-Account Merge:** React Context + `useReducer` (`ADD_BOOK`, `REMOVE_BOOK`, `CLEAR_LIST`, `MERGE_GUEST_LIST`) persisted to `localStorage`, with live count badge in the navbar and automatic deduplicated merge when a guest signs in.
- **Borrow Request Tracking & Automatic Fine Calculation:** Patrons submit borrow requests from their reading list (`POST /borrow-requests`); librarians approve, reject, or mark books returned (`PATCH /borrow-requests/:id`), automatically updating copy availability and calculating overdue fines via a pure `calculateFine(dueDate, returnDate, ratePerDay)` function.
- **Online Fine Payment (Sandbox Verification):** Server-side payment verification endpoint (`POST /borrow-requests/:id/pay-fine`) supporting Paystack/Stripe sandbox references before marking fines paid.
- **Conflict-Free Study Space Booking:** Controlled booking form (`spaceId`, `date`, `startTime`, `endTime`) backed by Prisma `findFirst` time-window overlap detection that returns `409 Conflict` on double-booking attempts.
- **Librarian Admin Dashboard (React):** Role-protected `/admin` UI for reviewing, approving, rejecting, and returning borrow requests (with optional return-date override for overdue fine testing) and confirming/cancelling space bookings.

### Advanced Capstone Feature (Week 6)
- **⭐ Book Reviews & Star Ratings (End-to-End API + UI):**
  - Full REST endpoints: `GET /books/:bookId/reviews`, `POST /books/:bookId/reviews` (create or update per patron), `PATCH /reviews/:id`, and `DELETE /reviews/:id` (owner or librarian moderation).
  - Real-time rating aggregation (`averageRating`, `reviewCount`, and 5-to-1 star distribution breakdown) exposed both on catalog cards (`BookCard`) and on the `BookDetail` page.
  - Interactive accessible star-picker component (`StarRating.jsx`) and rating distribution chart (`ReviewSection.jsx`).

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 5, React Router DOM 6, Context API + `useReducer`, Custom Responsive CSS |
| **Backend** | NestJS 10, TypeScript 5, Passport JWT, `bcrypt`, `class-validator`, `@nestjs/throttler` |
| **Database & ORM** | PostgreSQL (Supabase), Prisma ORM 5 (migrations + idempotent seed script) |
| **Testing & CI** | Jest 29, `ts-jest`, `@nestjs/testing`, Supertest (Unit + E2E), GitHub Actions CI |
| **Deployment** | Render (`render.yaml`) for `api/`, Vercel (`client/vercel.json`) for `client/` |

---

## 🗄️ Architecture & Database Schema

```mermaid
erDiagram
    User ||--o{ BorrowRequest : submits
    User ||--o{ Booking : reserves
    User ||--o{ Review : writes
    Genre ||--o{ Book : categorizes
    Book ||--o{ BorrowRequest : requested_in
    Book ||--o{ Review : receives
    Space ||--o{ Booking : scheduled_for
```

---

## 🖼️ Application Walkthrough & Screenshots

Key user flows verified across the application:

1. **Catalog & Ratings View (`/`)** — Responsive book cards with genre badges, live star rating pills (`★ 5.0 (1)`), debounced search, genre filter, sort controls, and one-click **+ Add to Reading List** buttons.
2. **Book Detail & Reviews (`/books/:id`)** — Full book metadata, copy availability, star distribution bars (5★–1★), and interactive review submission/deletion form.
3. **Reading List & Borrow Checkout (`/reading-list`, `/borrow`)** — Manage saved books, merge guest reading list items on login, submit borrow requests, and pay overdue fines.
4. **Space Booking (`/spaces`)** — Study room dropdown populated from PostgreSQL, date & time pickers, live double-booking `409 Conflict` feedback, and personal reservation list.
5. **Librarian Admin Dashboard (`/admin`)** — Protected management console to approve/reject/return borrow requests with automatic fine computation and manage all space bookings.

*(Add captured PNG screenshots to `docs/screenshots/` after deployment and reference them here as `![Catalog View](./docs/screenshots/catalog.png)`.)*

---

## 🚀 Local Setup Instructions

### 1. Prerequisites
- **Node.js** v20+ and **npm** v9+
- A **PostgreSQL** database URL (local Postgres or Supabase pooler URL)

### 2. Clone the Repository
```bash
git clone https://github.com/Glitchelle2005/library-management-system.git
cd library-management-system
```

### 3. Backend Setup (`api/`)
```bash
cd api
npm install
cp .env.example .env
```
Edit `api/.env` with your PostgreSQL `DATABASE_URL` and `JWT_SECRET`, then run:
```bash
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run start:dev
```
The API will be live at `http://localhost:3000` (`GET /health` returns `{ "status": "ok" }`).

### 4. Frontend Setup (`client/`)
Open a new terminal:
```bash
cd client
npm install
cp .env.example .env
```
Verify `client/.env` contains:
```env
VITE_API_URL=http://localhost:3000
```
Start the dev server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 5. Seeded Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Librarian (Admin)** | `head.librarian@library.org` | `Password123!` |
| **Patron** | `patron.john@example.com` | `Password123!` |

---

## 🧪 Running the Test Suite

Unit tests (mocked Prisma + pure functions) and end-to-end HTTP tests (Supertest + NestJS `TestingModule`) cover role checks, booking conflict detection, fine calculation, and reviews:

```bash
cd api
npm test          # Unit tests: fine-calculator, roles.guard, bookings.service, borrow-requests.service, reviews.service
npm run test:e2e  # E2E tests: auth, RBAC 401/403/200, booking 409 conflicts, late-return fines, reviews CRUD
```

---

## 📄 Additional Documentation

- [DEPLOYMENT.md](./DEPLOYMENT.md) — Production deployment steps for `api/` and `client/` and issues resolved.
- [CONTRIBUTIONS.md](./CONTRIBUTIONS.md) — Detailed breakdown of individual contributions.
- [docs/postman_collection.json](./docs/postman_collection.json) — Postman collection for API testing.
