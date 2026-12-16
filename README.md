# TripSplit

TripSplit helps groups of friends plan a trip together and split expenses fairly—even when members join late or leave early. It combines route itinerary planning on an interactive map, member participation date tracking, integer-paise time-based expense splitting, and an optimized settlement plan with UPI deep links, QR codes, and PDF export.

---

## Features

- **Authentication & Profile**: Email/password registration and login with bcrypt password hashing and `httpOnly` JWT cookies. Users can save their UPI ID in their profile.
- **Trip Planning & Map**: Create, edit, and delete trips; add stops with coordinates, arrival/departure timestamps, and travel mode; reorder stops; view the route polyline and per-stop spending on a Leaflet + OpenStreetMap map and timeline.
- **Member Management**: Invite friends by email or shareable invite code/link (`/join/:inviteCode`). Track each member's `joinDate` and `leaveDate` (editable by the trip owner). Role-based access control (`OWNER` vs `MEMBER`).
- **Expense Management**: Record expenses with single or multiple payers, optional stop tagging, and three split methods:
  - `EQUAL` among selected participants
  - `EXACT` per-member amounts (validated to sum to the total)
  - `TIME_BASED` (person-nights overlap within stay dates based on each member's `joinDate` and `leaveDate`; zero-overlap members pay nothing)
- **Live Split Preview**: Preview each participant's exact share before saving an expense.
- **Optimized Settlements & UPI**: Derive live net balances, generate at most $n - 1$ transfers via greedy debtor/creditor matching, pay via `upi://pay` deep links or QR codes, and mark settlements as `PAID`.
- **Trip Summary & PDF Export**: View total spend, paid vs owed per member, Recharts category/day charts, and download a server-generated PDF summary (`pdfkit`).

---

## Tech Stack

- **Frontend (`/client`)**: React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios, React Hook Form + Zod, Leaflet (`react-leaflet`), Recharts, `qrcode.react`
- **Backend (`/server`)**: Node.js, Express, TypeScript, Prisma ORM, Zod, `bcrypt`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `pdfkit`
- **Database**: PostgreSQL
- **Testing**: Vitest (unit tests) + Supertest (API integration tests)
- **DevOps / Deployment**: Docker + Docker Compose, GitHub Actions CI, Vercel (client), Render (server), Neon (Postgres)

---

## Architecture Diagram

```mermaid
flowchart LR
  User["Browser (React 18 + Vite)"] -->|HTTPS + httpOnly JWT Cookie| API["Express REST API (/api)"]
  API --> Routes["Routes + Zod Validation + Auth/RBAC Middleware"]
  Routes --> Controllers["Controllers"]
  Controllers --> Services["Services"]
  Services --> SplitEngine["Pure splitEngine.ts (Integer Paise)"]
  Services --> PDF["pdf.service.ts (pdfkit)"]
  Services --> Prisma["Prisma ORM (Transactions)"]
  Prisma --> Postgres[("PostgreSQL")]
```

---

## Folder Structure

```text
FairTrip/
├── .github/workflows/ci.yml
├── .gitignore
├── docker-compose.yml
├── package.json
├── README.md
├── client/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       ├── types.ts
│       ├── api/
│       │   ├── auth.ts
│       │   ├── client.ts
│       │   ├── expenses.ts
│       │   ├── members.ts
│       │   ├── settlements.ts
│       │   ├── stops.ts
│       │   └── trips.ts
│       ├── components/
│       │   ├── AddExpenseModal.tsx
│       │   ├── EmptyState.tsx
│       │   ├── ErrorBanner.tsx
│       │   ├── Layout.tsx
│       │   ├── LoadingSpinner.tsx
│       │   ├── ProtectedRoute.tsx
│       │   ├── TripExpensesTab.tsx
│       │   ├── TripItineraryTab.tsx
│       │   ├── TripMembersTab.tsx
│       │   ├── TripOverviewTab.tsx
│       │   ├── TripSettleUpTab.tsx
│       │   └── TripSummaryTab.tsx
│       ├── context/
│       │   └── AuthContext.tsx
│       ├── pages/
│       │   ├── DashboardPage.tsx
│       │   ├── JoinTripPage.tsx
│       │   ├── LandingPage.tsx
│       │   ├── LoginPage.tsx
│       │   ├── ProfilePage.tsx
│       │   ├── RegisterPage.tsx
│       │   └── TripDetailPage.tsx
│       └── utils/
│           ├── dates.ts
│           ├── money.ts
│           └── splitPreview.ts
└── server/
    ├── .env.example
    ├── Dockerfile
    ├── eslint.config.js
    ├── package.json
    ├── tsconfig.json
    ├── vitest.config.ts
    ├── prisma/
    │   ├── schema.prisma
    │   ├── seed.ts
    │   └── migrations/
    │       ├── migration_lock.toml
    │       └── 20261216000000_init/migration.sql
    ├── src/
    │   ├── app.ts
    │   ├── index.ts
    │   ├── config/
    │   │   ├── env.ts
    │   │   └── prisma.ts
    │   ├── controllers/
    │   │   ├── auth.controller.ts
    │   │   ├── expense.controller.ts
    │   │   ├── member.controller.ts
    │   │   ├── settlement.controller.ts
    │   │   ├── stop.controller.ts
    │   │   └── trip.controller.ts
    │   ├── lib/
    │   │   ├── errors.ts
    │   │   └── splitEngine.ts
    │   ├── middleware/
    │   │   ├── auth.ts
    │   │   ├── errorHandler.ts
    │   │   ├── tripAccess.ts
    │   │   └── validate.ts
    │   ├── routes/
    │   │   ├── auth.routes.ts
    │   │   ├── expense.routes.ts
    │   │   ├── index.ts
    │   │   ├── member.routes.ts
    │   │   ├── settlement.routes.ts
    │   │   ├── stop.routes.ts
    │   │   └── trip.routes.ts
    │   ├── schemas/
    │   │   ├── auth.schema.ts
    │   │   ├── expense.schema.ts
    │   │   ├── member.schema.ts
    │   │   ├── settlement.schema.ts
    │   │   ├── stop.schema.ts
    │   │   └── trip.schema.ts
    │   └── services/
    │       ├── auth.service.ts
    │       ├── expense.service.ts
    │       ├── member.service.ts
    │       ├── pdf.service.ts
    │       ├── settlement.service.ts
    │       ├── stop.service.ts
    │       └── trip.service.ts
    └── tests/
        ├── api/
        │   ├── api.test.ts
        │   └── helpers.ts
        └── unit/
            └── splitEngine.test.ts
```

---

## Local Setup (Windows PowerShell & macOS/Linux)

### Prerequisites
- Node.js 20+
- PostgreSQL 15+ (local PostgreSQL or Docker Desktop)

> **Windows PowerShell tip**: Always quote paths that contain spaces (for example, `Set-Location "C:\path\to\FairTrip"`).

### 1. Configure Environment Variables

In **Windows PowerShell**:

```powershell
Set-Location "C:\path\to\FairTrip"
Copy-Item "server\.env.example" "server\.env"
Copy-Item "server\.env.test.example" "server\.env.test"
Copy-Item "client\.env.example" "client\.env"
```

In **macOS / Linux**:

```bash
cp server/.env.example server/.env
cp server/.env.test.example server/.env.test
cp client/.env.example client/.env
```

Update:
- `server/.env`: set `DATABASE_URL` to your development PostgreSQL database and set a strong `JWT_SECRET` (32+ chars).
- `server/.env.test`: set `DATABASE_URL` to a **separate test database** (the database name or host must contain `test`, e.g. `tripsplit_test`; API tests refuse to run otherwise so demo/dev data can never be wiped).

### 2. Install Dependencies

```powershell
npm install
```

### 3. Run Prisma Migrations & Generate Client

```powershell
npm --workspace=server run prisma:generate
npm --workspace=server run prisma:migrate:deploy
```

### 4. Seed Demo Data

```powershell
npm run seed
```

Demo login created by the seed script:
- **Email**: `demo@tripsplit.dev`
- **Password**: `Demo@1234`
- **Preloaded Trip**: `Goa 5-Day Getaway` (invite code `GOA2026`, 4 members with staggered join/leave dates, 5 stops, and 12 expenses)

### 5. Run Both Dev Servers

```powershell
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`

### Alternative: Docker Compose (Postgres + Server)

```powershell
docker compose up --build
```

---

## How to Run Tests & Lint

Before running API tests, ensure the test database in `server/.env.test` has migrations applied:

```powershell
# Run only pure splitEngine unit tests (no DB required)
npm --workspace=server run test:unit

# Run only Supertest API tests (uses server/.env.test)
npm --workspace=server run test:api

# Run all unit + Supertest API tests
npm test

# Run ESLint + TypeScript checks across client and server
npm run lint
```

---

## API Summary (`/api`)

| Area | Method & Endpoint | Description |
| :--- | :--- | :--- |
| Health | `GET /api/health` | Service health check |
| Auth | `POST /api/auth/register` | Register account & set httpOnly cookie |
| Auth | `POST /api/auth/login` | Login & set httpOnly cookie |
| Auth | `POST /api/auth/logout` | Clear auth cookie |
| Auth | `GET /api/auth/me` | Get authenticated user |
| Auth | `PATCH /api/auth/me` | Update user name and UPI ID |
| Trips | `GET /api/trips` | List trips the user belongs to |
| Trips | `POST /api/trips` | Create trip (caller becomes `OWNER`) |
| Trips | `POST /api/trips/join` | Join a trip via `inviteCode` |
| Trips | `GET /api/trips/:id` | Get trip details, members, and stops |
| Trips | `PATCH /api/trips/:id` | Update trip (owner only) |
| Trips | `DELETE /api/trips/:id` | Delete trip (owner only) |
| Trips | `GET /api/trips/:id/summary` | Full financial summary & charts data |
| Trips | `GET /api/trips/:id/summary/pdf` | Download server-generated PDF report |
| Members | `GET /api/trips/:id/members` | List trip members |
| Members | `POST /api/trips/:id/members` | Invite existing user by email (owner only) |
| Members | `PATCH /api/trips/:id/members/:memberId` | Update member `joinDate` / `leaveDate` (owner only) |
| Members | `DELETE /api/trips/:id/members/:memberId` | Remove member (owner only) |
| Stops | `GET /api/trips/:id/stops` | List stops with per-stop expense totals |
| Stops | `POST /api/trips/:id/stops` | Add itinerary stop |
| Stops | `PATCH /api/trips/:id/stops/reorder` | Reorder stops via `stopIds` array |
| Stops | `PATCH /api/trips/:id/stops/:stopId` | Edit stop |
| Stops | `DELETE /api/trips/:id/stops/:stopId` | Delete stop |
| Expenses | `GET /api/trips/:id/expenses` | List trip expenses with payers & splits |
| Expenses | `POST /api/trips/:id/expenses` | Create expense inside DB transaction |
| Expenses | `PATCH /api/trips/:id/expenses/:expenseId` | Update expense inside DB transaction |
| Expenses | `DELETE /api/trips/:id/expenses/:expenseId` | Delete expense |
| Settlements | `GET /api/trips/:id/settlements` | Compute balances, `n-1` transfers & UPI links |
| Settlements | `POST /api/trips/:id/settlements` | Record a transfer as `PAID` (receiver or owner only) |
| Settlements | `DELETE /api/trips/:id/settlements/:settlementId` | Undo a `PAID` settlement (receiver or owner only) |

---

## Split & Settlement Algorithm

All money calculations live in the pure module `server/src/lib/splitEngine.ts` using **integer paise** (`100 paise = 1 INR`). Floats are never used for storage or arithmetic.

1. **`splitEqual(totalPaise, participantIds)`**:
   - Sorts `participantIds` ascending, assigns `Math.floor(totalPaise / n)` to each, and distributes `totalPaise % n` extra paise (`+1`) to the first `remainder` participants in sorted ID order.
2. **`splitExact(totalPaise, exactShares)`**:
   - Validates every share is a non-negative integer and verifies `sum(shares) === totalPaise`.
3. **`splitTimeBased(totalPaise, rangeStart, rangeEnd, members)`**:
   - Normalizes dates to UTC day indices.
   - For a multi-day stay `[rangeStart, rangeEnd)`, each member's overlap is `max(0, min(rangeEnd, leaveDate) - max(rangeStart, joinDate))` nights (single-day ranges count `1` if `joinDate <= day <= leaveDate`).
   - Members with `0` overlap pay `0`.
   - Active members receive `floor((totalPaise * units) / totalUnits)` using `BigInt` precision, and any remainder paise are distributed via largest fractional remainder (ties broken by sorted `memberId`).
4. **`computeBalances(memberIds, expenses, paidSettlements)`**:
   - Net balance per member = $\sum \text{paid} - \sum \text{owed} + \sum \text{paidSettlementsSent} - \sum \text{paidSettlementsReceived}$.
5. **`minimizeTransfers(balances)`**:
   - Splits members into creditors (`balance > 0`) and debtors (`balance < 0`).
   - Repeatedly matches the largest creditor with the largest debtor for `min(creditor, debtor)`, decrementing both until zero.
   - Each step eliminates at least one non-zero balance, guaranteeing **at most $n - 1$ transfers**.
   - *Note on optimality*: Finding the absolute minimum number of transfers across arbitrary balances reduces to subset-sum partitioning (NP-hard). Greedy largest-creditor/largest-debtor matching is a deterministic polynomial-time approximation ($O(n^2 \log n)$) that always zeroes all balances in $\le n - 1$ payments.

---

## Deployment (Vercel + Render + Neon)

1. **Database (Neon)**:
   - Create a PostgreSQL project on [Neon](https://neon.tech).
   - Copy **both**:
     - The **direct (non-pooled)** connection string (without `-pooler` in the host) for `prisma migrate deploy`.
     - The **pooled** connection string (or direct if using low concurrency) for runtime queries.
2. **Backend (Render)**:
   - Create a Web Service on [Render](https://render.com) pointing to `/server` (either using `server/Dockerfile` or Node build `npm install && npm run build`, start command `npx prisma migrate deploy && npm start`).
   - Use the **direct, non-pooled** Neon `DATABASE_URL` when running `npx prisma migrate deploy` (Prisma advisory locks require a direct PostgreSQL connection rather than PgBouncer transaction pooling).
   - Set environment variables:
     - `NODE_ENV=production`
     - `DATABASE_URL=<Neon direct or pooled connection string>`
     - `JWT_SECRET=<random 32+ char secret>`
     - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
     - `COOKIE_SECURE=true`
     - `COOKIE_SAME_SITE=none`
3. **Frontend (Vercel)**:
   - Import the repo in [Vercel](https://vercel.com) with Root Directory set to `client`.
   - Build Command: `npm run build`, Output Directory: `dist`.
   - Set environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
   - `client/vercel.json` is already included for SPA deep-link rewrites (`/trips/:id`, `/join/:inviteCode`).

---

## Screenshots

- *Dashboard & My Trips* — *(Add screenshot after deployment)*
- *Itinerary Map & Stop Timeline* — *(Add screenshot after deployment)*
- *Add Expense Modal with Live Split Preview* — *(Add screenshot after deployment)*
- *Settle Up Plan with UPI QR Code* — *(Add screenshot after deployment)*
- *Trip Summary Charts & PDF Export* — *(Add screenshot after deployment)*
