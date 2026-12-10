# Advertex Database

PostgreSQL 18 database using the `pgcrypto` extension.

| File | Contents | In Git? |
|---|---|---|
| `schema.sql` | Structure, functions and the permission list. No business data. | Yes |
| `Advertex.backup` | Full dump including real data | No, keep it private |

## Option A: new setup from `schema.sql` (recommended)

Run from the project root, on an empty database:

```bash
createdb -U postgres Advertex
psql -U postgres -d Advertex -v ON_ERROR_STOP=1 -f Database/schema.sql
```

Start the backend, then register the first admin (the login page has no registration form):

```bash
curl -X POST https://localhost:7023/api/Auth/register -H "Content-Type: application/json" \
  -d '{"loginId":"admin","email":"you@example.com","fullName":"Admin","password":"<StrongPass#1>","confirmPassword":"<StrongPass#1>"}'
```

On Windows PowerShell use this instead:

```powershell
$body = @{loginId="admin"; email="you@example.com"; fullName="Admin"; password="<StrongPass#1>"; confirmPassword="<StrongPass#1>"} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri https://localhost:7023/api/Auth/register -ContentType "application/json" -Body $body
```

Registration does not grant permissions, so run this once in `psql`:

```sql
INSERT INTO user_permissions (user_id, permission_id, is_allowed)
SELECT u.user_id, p.permission_id, true
FROM users u CROSS JOIN permissions p
WHERE u.is_system_admin
ON CONFLICT (user_id, permission_id) DO UPDATE SET is_allowed = true;
```

## Option B: restore existing data (needs the private backup)

```bash
createdb -U postgres Advertex
pg_restore -U postgres -d Advertex --no-owner Database/Advertex.backup
```

Sign in with an existing account.

## Tables

| Area | Tables |
|---|---|
| Access | `users`, `permissions`, `user_permissions`, `password_reset_tokens` |
| People | `employees`, `employee_attendance`, `labour` |
| Masters | `sites`, `firms`, `suppliers`, `expense_categories`, `work_types` |
| Money | `expenses`, `petty_cash`, `payment_credit`, `supplier_payments` |
| Labour billing | `labour_bills`, `labour_bill_items` |
| History | `audit_logs` |

`p_role_id` and `v_role_id` also exist and look like leftovers.

## Main relationships

- `labour_bills` belongs to a site and a labour; `labour_bill_items` belongs to a bill and a work type.
- `expenses` links to a site, category, labour and paying employee.
- `supplier_payments` links to a supplier and a firm.
- `payment_credit` links to a supplier and an employee.
- `users` may link to one employee.

## Functions and rules

Business logic lives in `fn_<entity>_<action>` functions; their names are listed in `Backend/Constants/DbFunctions.cs`.

- `audit_logs` is append-only (updates and deletes are blocked).
- The system admin cannot be deleted or lose that flag.
- Deleting an employee with linked records only deactivates them.
- Login ID and email are unique, ignoring case.

## Backup

After a schema change, regenerate and commit `schema.sql` too. `pg_dump --schema-only` leaves out the permission rows, so also export them. A setup from these two files runs `schema.sql` first, then `permissions.sql`:

```bash
# full private backup
pg_dump -U postgres -Fc Advertex -f Database/Advertex.backup
# files that are safe to commit
pg_dump -U postgres --schema-only --no-owner Advertex -f Database/schema.sql
pg_dump -U postgres --data-only -t permissions Advertex -f Database/permissions.sql
```