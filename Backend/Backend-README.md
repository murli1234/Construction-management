# Advertex Backend

ASP.NET Core Web API on .NET 10. Data access uses Dapper calling PostgreSQL functions, with JWT authentication and per-user permissions.

## Run

```bash
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=Advertex;Username=postgres;Password=<your-password>"
dotnet user-secrets set "Jwt:Key" "<at-least-32-random-characters>"
dotnet restore
dotnet run --launch-profile https   # https://localhost:7023 and http://localhost:5194
```

In Development the OpenAPI document is at `/openapi/v1.json`.

## Configuration (`appsettings.json`)

| Section | Settings |
|---|---|
| `ConnectionStrings` | `DefaultConnection` |
| `Jwt` | `Issuer`, `Audience`, `ExpiryMinutes` (30), `Key` (user secrets) |
| `Email` | `Enabled`, `Host`, `Port`, `Username`, `Password`, `FromEmail`, `FromName` |
| `FileUpload` | `MaxFileSizeBytes` (10 MB), photo size and quality, `StoragePath` |
| `App` | `FrontendUrl`, used in reset links |

With `Email:Enabled` set to `false`, emails (including reset links) are written to the log instead of sent.

## Structure

```
Controllers/    API endpoints
DTO/, AuditLogs/  Request and response objects
Models/         Entities and AppDbContext
Repositories/   Auth, permission and audit data access
Services/       JWT, password, email, reset token, audit logging
Constants/      Database function names (DbFunctions.cs)
Uploads/        Employee and labour bill files
```

## Authentication

Send `Authorization: Bearer <token>`. Each request also checks that the session is still valid (active user, current token version). Passwords are hashed with BCrypt and need 8-72 characters with upper case, lower case, a number and a special character, and no spaces.

## API

All paths start with `/api`.

**Standard modules** share this shape: `GET /<module>` (list), and `POST /<module>/get`, `/create`, `/update`, `/delete`.

| Module | Permission prefix |
|---|---|
| `Suppliers` | `supplier` |
| `Firms` | `firm` |
| `Sites` | `site` |
| `ExpenseCategories` | `expense_category` |
| `WorkTypes` | `work_type` |
| `Employees` | `employee` |
| `EmployeeAttendances` | `attendance` |
| `Labours` | `labour` |
| `LabourBills`, `LabourBillItems` | `labour_bill` |
| `Expenses` | `expense` |
| `PettyCash` | `petty_cash` |
| `PaymentCredits` | `payment_credit` |
| `SupplierPayments` | `supplier_payment` |

**Other endpoints**

| Endpoint | Purpose |
|---|---|
| `GET Auth/register-status` | Is first-admin registration open? |
| `POST Auth/register` | Create the first admin only |
| `POST Auth/login`, `Auth/logout`, `GET Auth/me` | Session |
| `POST Auth/change-password`, `forgot-password`, `reset-password`, `admin-reset-password` | Passwords |
| `POST Auth/create-user` | Create a login for an employee |
| `GET Auth/permissions`, `POST Auth/user-permissions`, `Auth/set-user-permission` | Permissions |
| `POST UserPermissions/get`, `UserPermissions/set` | User permissions |
| `GET EmployeePermissions/employees`, `POST EmployeePermissions/get`, `save`, `remove` | Employee-wise permissions |
| `POST EmployeeFiles/upload` | Photo and passbook (multipart) |
| `POST LabourBillFiles/upload` | Bill photo (multipart) |
| `GET AuditLogs`, `GET AuditLogs/{id}`, `POST AuditLogs/restore` | Audit log |

`FRONTEND_API_GUIDE.md` has request field details, but parts are out of date (it lists a Roles module that has no controller). Trust the controllers if they differ.

## Notes

- `Program.cs` prints JWT debug lines to the console. Remove them before production.
- HTTPS redirection is commented out.
- Check the SixLabors ImageSharp licence terms before commercial use.
