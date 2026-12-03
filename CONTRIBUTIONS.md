# 👥 Team Contributions

This capstone project was completed as a **solo full-stack submission**. Below is the breakdown of everything designed, implemented, tested, and documented.

---

## Michelle Wanjiru (`@Glitchelle2005`) — Solo Full-Stack Developer

### 1. Database Modeling & Migrations (`api/prisma/`)
- Designed and evolved the PostgreSQL relational schema (`api/prisma/schema.prisma`) with `Role`, `BorrowStatus`, and `BookingStatus` enums and `User`, `Genre`, `Book`, `Review`, `BorrowRequest`, `Space`, and `Booking` models.
- Authored versioned SQL migrations (`api/prisma/migrations/`) and built an idempotent seed script (`api/prisma/seed.ts`) populating 5 genres, 20 books, seeded `LIBRARIAN` and `PATRON` accounts with `bcrypt`-hashed passwords, sample reviews, and 5 library study spaces.

### 2. Backend API, Security & Business Logic (`api/src/`)
- **Catalog & Auth:** Built full CRUD modules for `Genres` and `Books` (filtering, search, pagination, DTO validation via `class-validator`), JWT authentication (`AuthModule`, `JwtStrategy`, `JwtAuthGuard`), role-based access control (`@Roles()`, `RolesGuard`), rate-limited login (`@nestjs/throttler`), and `/users/profile`.
- **Borrow Tracking & Fine Calculation:** Implemented `BorrowRequestsModule` supporting patron reading-list checkout (`POST /borrow-requests`), librarian-only status management (`PATCH /borrow-requests/:id`) with inventory tracking, pure typed `calculateFine(dueDate, returnDate, ratePerDay)` overdue calculation, and server-side sandbox fine payment verification (`POST /borrow-requests/:id/pay-fine`).
- **Conflict-Free Space Booking:** Implemented `BookingsModule` and `SpacesController` with server-side overlap detection via `prisma.booking.findFirst` throwing `ConflictException` (`409`) on double bookings, plus librarian admin management routes.
- **Advanced Capstone Feature — Book Reviews & Star Ratings:** Built `ReviewsModule` (`GET /books/:bookId/reviews`, `POST /books/:bookId/reviews`, `PATCH /reviews/:id`, `DELETE /reviews/:id`) with per-patron upsert behavior, ownership/librarian moderation guards, and rating aggregation (`averageRating`, `reviewCount`, star distribution) integrated into `BooksService`.

### 3. Frontend Application (`client/src/`)
- Built the React/Vite patron interface: `HomePage`, `BookGrid` (with skeleton loaders, sorting, genre filter), debounced `SearchBar`, `BookCard`, and `BookDetail`.
- Implemented the global state layer: `ReadingListContext` (`useReducer` with `ADD_BOOK`, `REMOVE_BOOK`, `CLEAR_LIST`, `MERGE_GUEST_LIST` + `localStorage` persistence and guest-to-account merge on login) and `AuthContext`.
- Built `Navbar` (live reading list badge + role-aware links), `ProtectedRoute`, `AdminRoute`, `LoginPage`, `RegisterPage`, `ReadingListPage`, `SpaceBookingPage`, and the stretch **Librarian Admin Dashboard** (`AdminDashboardPage`).
- Built the interactive **Book Reviews & Star Ratings UI** (`StarRating.jsx` and `ReviewSection.jsx`) with live star distribution bars and rating badges across the catalog.

### 4. Testing, CI/CD & Documentation
- Authored Jest unit tests (`fine-calculator.spec.ts`, `roles.guard.spec.ts`, `bookings.service.spec.ts`, `borrow-requests.service.spec.ts`, `reviews.service.spec.ts`) and a full Supertest E2E suite (`api/test/app.e2e-spec.ts`) covering auth, RBAC, booking conflicts, late-return fine calculation, and reviews.
- Configured GitHub Actions CI (`.github/workflows/ci.yml`), production deployment manifests (`render.yaml`, `client/vercel.json`, `/health` endpoint, production CORS), and documentation (`README.md`, `DEPLOYMENT.md`, `CONTRIBUTIONS.md`).
