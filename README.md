# FairTrip 🌍

**Plan trips together. Split expenses fairly. Settle up easily.**

FairTrip is a full-stack trip planning and expense management application that helps groups organize itineraries, manage members, track shared expenses, and calculate fair settlements—even when some members join late or leave early.

It combines interactive route planning, flexible expense splitting, time-based cost allocation, and settlement calculations in one platform.

## ✨ Features

### 🗺️ Trip Planning
- Create, update, and delete trips.
- Add, edit, remove, and reorder stops.
- Track arrival times, departure times, coordinates, and travel modes.
- Visualize routes on an interactive Leaflet map using OpenStreetMap.

### 👥 Member Management
- Register and log in securely.
- Invite members through email or shareable invite codes.
- Manage trip members using Owner and Member roles.
- Track each member's joining and leaving dates.
- Control access to trip information and operations.

### 💰 Smart Expense Management
- Record expenses with one or multiple payers.
- Select the participants responsible for each expense.
- Support three splitting methods:
  - **Equal Split:** Divide an expense equally among selected participants.
  - **Exact Split:** Assign specific amounts to individual participants.
  - **Time-Based Split:** Allocate eligible accommodation costs based on overlapping stay durations.
- Preview expense shares before saving.
- Associate expenses with itinerary stops when applicable.

### 🤝 Optimized Settlement
- Calculate each member's net balance.
- Identify who owes money and who should receive it.
- Generate a settlement plan with at most `n - 1` transfers for `n` members with balances.
- Generate UPI payment links and QR codes.
- Record completed settlements and track outstanding amounts.

### 📊 Trip Summary and Reports
- View total trip expenditure.
- Compare amounts paid and owed by each member.
- Analyze spending by category and day.
- Download PDF expense summaries.

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Styling | Tailwind CSS, shadcn/ui |
| Routing and Data | React Router, TanStack Query, Axios |
| Forms and Validation | React Hook Form, Zod |
| Maps | Leaflet, React Leaflet, OpenStreetMap |
| Charts | Recharts |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, bcrypt, HTTP-only cookies |
| Testing | Vitest, Supertest |
| DevOps | Docker, Docker Compose, GitHub Actions |
| Deployment | Vercel, Render, Neon PostgreSQL |

## 🏗️ Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express REST API]
    B --> C[Authentication and RBAC]
    C --> D[Routes and Validation]
    D --> E[Controllers]
    E --> F[Services]
    F --> G[Expense Split Engine]
    F --> H[Settlement Engine]
    F --> I[PDF Report Service]
    F --> J[Prisma ORM]
    J --> K[(PostgreSQL)]
```

The frontend communicates with the backend through REST APIs. The backend validates requests, checks permissions, processes business logic, and stores data in PostgreSQL using Prisma ORM.

## 🧮 Expense Splitting and Settlement Logic

FairTrip uses integer paise for monetary calculations to avoid floating-point rounding errors.

- **Equal Split:** Divides the total among selected participants and distributes any remaining paise deterministically.
- **Exact Split:** Validates that the individual shares are non-negative integers and add up to the expense total.
- **Time-Based Split:** Calculates each member's eligible stay duration and allocates expenses proportionally.
- **Balance Calculation:** Computes the net amount each member should receive or pay.
- **Settlement Optimization:** Matches debtors with creditors to settle all balances in at most `n - 1` transfers.

The settlement algorithm uses a deterministic greedy approach. It minimizes unnecessary transfers in many cases, but it does not guarantee the absolute minimum number of transfers for every possible balance configuration.

## 📁 Project Structure

```text
FairTrip/
├── .github/
│   └── workflows/
│       └── ci.yml
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── utils/
│   └── package.json
├── server/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── lib/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── schemas/
│   │   └── services/
│   ├── tests/
│   └── package.json
├── docker-compose.yml
├── package.json
├── .gitignore
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js 20 or later
- PostgreSQL 15 or later, or Docker Desktop
- npm

### 1. Clone the Repository

```bash
git clone https://github.com/VarshaGannoju/FairTrip.git
cd FairTrip
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment files.

**Windows PowerShell:**

```powershell
Copy-Item "server\.env.example" "server\.env"
Copy-Item "server\.env.test.example" "server\.env.test"
Copy-Item "client\.env.example" "client\.env"
```

Configure the required values in the environment files, including your PostgreSQL connection string and a strong JWT secret. Use a separate test database for API tests.

Never commit real secrets or environment files to GitHub.

### 4. Generate Prisma Client and Apply Migrations

```bash
npm --workspace=server run prisma:generate
npm --workspace=server run prisma:migrate:deploy
```

### 5. Seed Demo Data

```bash
npm run seed
```

If the seed script is configured as described in the project setup, it creates sample trip data for local testing.

### 6. Start the Application

```bash
npm run dev
```

Default local URLs:

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000/api

Alternatively, use Docker Compose if Docker is installed and configured:

```bash
docker compose up --build
```

## 🧪 Testing and Code Quality

Run the unit tests:

```bash
npm --workspace=server run test:unit
```

Run API integration tests:

```bash
npm --workspace=server run test:api
```

Run the complete test suite:

```bash
npm test
```

Run lint checks:

```bash
npm run lint
```

API tests require a separately configured test database with the required migrations applied.

## 🌐 Deployment

FairTrip supports the following deployment architecture:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Neon PostgreSQL

Configure the required environment variables in the respective hosting platforms before deployment. Keep database credentials and JWT secrets on the server and never expose them in frontend code.

## 🔒 Security

- Password hashing with bcrypt.
- HTTP-only JWT cookies.
- Role-based access control.
- Request validation using Zod.
- Security middleware with Helmet.
- Rate limiting for API requests.
- Database access through Prisma ORM.

## 🖼️ Screenshots

Add screenshots of the following features after running or deploying the application:

- Dashboard and trips list
- Interactive itinerary map
- Expense creation and split preview
- Settlement plan with UPI QR code
- Trip summary and PDF report

## 🎯 Project Goals

FairTrip aims to make group travel easier by combining itinerary management, transparent expense allocation, and simplified settlements in a single application.

**Built with React, TypeScript, Node.js, Express, and PostgreSQL.**

---

**Author:** Varsha Gannoju

**GitHub:** [VarshaGannoju](https://github.com/VarshaGannoju)
