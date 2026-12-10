# Advertex Frontend

React 19 single-page app built with Vite 8. Uses React Router, Axios, lucide-react icons and CSS Modules.

## Run

```bash
npm install
npm run dev       # http://localhost:5173
```

| Script | Purpose |
|---|---|
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the build |
| `npm run lint` | Lint with oxlint |

The backend must be running first.

## Configuration

The API address is hard-coded in two places. Change both when deploying:

- `src/services/api.js`: `https://localhost:7023/api`
- `src/modules/employees/EmployeeProfile.jsx`: `API_BASE` (used for file URLs)

The backend CORS policy in `Program.cs` must also allow the frontend's address (`npm run preview` uses a different port, so API calls are blocked by default).

## Structure

```
src/
├── main.jsx                 Entry point, BrowserRouter
├── App.jsx                  Routes and login guard
├── components/layout/       Sidebar, Topbar
├── services/api.js          Axios instance, adds the JWT
└── modules/<feature>/       Page (.jsx), service (.js), styles (.module.css)
```

## Routes

| Path | Screen |
|---|---|
| `/login` | Login and forced password change |
| `/` | Dashboard (welcome page) |
| `/sites` | Sites |
| `/firms` | Firms |
| `/employees`, `/employees/:employeeId` | Employee list and profile |
| `/labours` | Labour list |
| `/labour-billing` | Labour bills and items |
| `/labour-amounts` | Labour amounts |
| `/expenses` | Expenses |
| `/supplier-payments` | Supplier payments |
| `/payment-credits` | Payment credits |
| `/petty-cash` | Petty cash |
| `/permissions` | User permissions |
| `/audit-log` | Audit log |

## Authentication

The token is stored in `sessionStorage` as `authToken` and the user details as `authUser`, so closing the tab signs you out. Users flagged `mustChangePassword` stay on the login page until they change it.

Screens use the user's permissions to show actions. The backend enforces them.

## Adding a page

1. Create `src/modules/<feature>/` with the page, service and styles.
2. Add a `<Route>` in `App.jsx`.
3. Add a link in `components/layout/Sidebar/Sidebar.jsx`.
