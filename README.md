# Advertex: Construction Management System

A web application to manage sites, employees, labour billing, expenses, suppliers, firms, petty cash and payments, with per-user permissions and an audit log.

| Layer | Technology | Docs |
|---|---|---|
| Frontend | React 19, Vite 8, React Router 7, Axios | [Frontend/README.md](Frontend/README.md) |
| Backend | ASP.NET Core (.NET 10), Dapper, JWT | [Backend/README.md](Backend/README.md) |
| Database | PostgreSQL 18, PL/pgSQL functions | [Database/README.md](Database/README.md) |

```
React (http://localhost:5173)
        |  HTTPS + JWT
ASP.NET Core API (https://localhost:7023/api)
        |  Dapper -> database functions
PostgreSQL (localhost:5432, database "Advertex")
```

## Project structure

```
AD vertex project/
├── Backend/     ASP.NET Core Web API
├── Frontend/    React + Vite app
└── Database/    schema.sql (structure and permission list)
```

## Prerequisites

- .NET SDK 10
- Node.js 20.19+ or 22.12+, with npm
- PostgreSQL 18 (the source database is 18.6)

## Setup (run the steps in this order)

### 1. Database
From the project root, create an empty database and load the schema:

```bash
createdb -U postgres Advertex
psql -U postgres -d Advertex -v ON_ERROR_STOP=1 -f Database/schema.sql
```

A new database has no users. After starting the backend (step 2), register the first admin and grant permissions as described in [Database/README.md](Database/README.md). To restore existing data instead, see Option B there.

### 2. Backend

```bash
cd Backend
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=Advertex;Username=postgres;Password=<your-password>"
dotnet user-secrets set "Jwt:Key" "<random-string-of-at-least-32-characters>"
dotnet dev-certs https --trust
dotnet restore
dotnet run --launch-profile https
```

The API will not start without `Jwt:Key`. Use the `https` profile, because the frontend calls port 7023.

### 3. Frontend (second terminal)

```bash
cd Frontend
npm install
npm run dev
```

Open http://localhost:5173 and sign in.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Jwt:Key is missing or too short` | Set the user secret shown in step 2 |
| Frontend shows a network error | Run the backend with the `https` profile and trust the dev certificate |
| CORS error | Use port 5173; it is the only allowed origin |
| `unsupported version` from `pg_restore` | Use the PostgreSQL 18 `pg_restore` |
| Logged out after 30 minutes | Expected: `Jwt:ExpiryMinutes` is 30 |
| Account locked | 5 wrong passwords lock the account for 15 minutes |
| New admin sees 403 errors | Grant permissions (see the database README) |

## Known gaps

- **Password reset page is missing.** The backend emails a `/reset-password?token=...` link, but the frontend has no such route.
- **"Projects" menu item has no page** and redirects to the dashboard.
- **Admin password reset is tied to user ID 1** in `AuthController`.
- **Uploaded files are public.** `/Uploads/...` is served without login, including passbooks.
- **API and frontend URLs are hard-coded** (see the Frontend README).
- No automated tests or database migrations were found.

## Before sharing or pushing to Git

- `Backend/appsettings.json` holds a database password. Keep the repository private, and remove and change the password before making it public.
- Do not commit `Backend/Uploads/`, `Database/*.backup`, `.vs/`, `bin/`, `obj/` or `node_modules/`. The uploads and backup can hold personal and bank data.