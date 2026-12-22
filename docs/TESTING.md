# Testing Guide & Verification Report

## Automated Test Suite

Run from `backend/`:

```bash
npm test
```

The suite (`backend/tests/integration.test.js`) uses an in-memory `db.query` mock so it runs anywhere without requiring a live MySQL server. It verifies:

1. **Error handling:** unknown API routes (`404`), malformed JSON payloads (`400`).
2. **Unauthenticated access guards:** `401` on protected APIs, `302 /login.html` on `/student/*`, `/lecturer/*`, and `/admin/*` pages.
3. **Authentication & registration:** privilege escalation blocked (`role: 'admin'`), weak password validation, duplicate email (`409`), `password_hash` never returned.
4. **Role-based access control (RBAC):** student and lecturer receive `403` on all admin endpoints; admin cannot suspend or demote own account (`400`).
5. **Laboratory booking workflow:** past dates (`400`), `end_time <= start_time` (`400`), maintenance/inactive lab blocked (`400`), overlapping approval conflict recheck (`409`), adjacent non-overlapping slot allowed (`200`), rejection requires reason (`400`/`200`), approved booking cannot be cancelled (`400`).
6. **Equipment booking workflow:** zero quantity (`400`), invalid return date (`400`), unavailable equipment (`400`), over-stock request (`409`), overlapping approval recheck (`409`), non-overlapping future range allowed (`200`), stock quantity reduction below borrowed units blocked (`400`), return recording restores stock and blocks double returns (`400`).
7. **Dashboards, reports & revocation:** public summary, role dashboards, admin report totals, immediate session revocation upon account suspension (`403`).
8. **Frontend links:** all internal `href` and `src` paths across all HTML pages resolve to existing files in `frontend/`.

## Live MySQL Verification Checklist

Because MySQL was not installed/running in the build environment, run these steps once MySQL 8.0+ is ready:

1. Copy `.env.example` to `.env` in the project root and set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `SESSION_SECRET`.
2. Import schema and seed data:
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```
3. Seed default user accounts (with `bcrypt` hashes):
   ```bash
   cd backend
   npm run seed:users
   ```
4. Start the server (`npm run dev`) and verify `GET http://localhost:3000/api/health` returns `200` with `"connected": true`.
5. Run through live end-to-end checks in browser (both desktop and mobile viewport):
   - Register a new student at `/register.html`, verify row exists in `users` with hashed password.
   - Log in as student, lecturer, and admin; verify sidebar navigation, mobile offcanvas menu, and profile dropdown.
   - Submit overlapping lab requests and confirm only the first can be approved.
   - Submit overlapping equipment requests exceeding stock, confirm second approval is rejected with `409`, then record a return on `/admin/returns.html` and verify available stock increases immediately.
   - Verify `/admin/reports.html` displays accurate counts and prints cleanly.
