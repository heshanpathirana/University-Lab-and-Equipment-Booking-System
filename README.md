# University Lab and Equipment Booking Management System

A full-stack, responsive web application designed for the **University of Sri Jayewardenepura, Sri Lanka** to streamline university laboratory reservations and laboratory equipment borrowing across desktop and mobile devices.

## Features by Role

### Student
- Self-register and log in securely.
- View personal dashboard with live booking counts, recent requests, upcoming approved bookings, recently added labs, and available equipment summary.
- Browse and filter laboratories by name, department, and status; view details and approved schedule availability.
- Browse and filter equipment by name, category, and status; inspect live date-range stock quantities and condition.
- Submit laboratory booking and equipment borrowing requests, track status, view rejection reasons, and cancel pending requests.
- Update profile details and change password.

### Lecturer
- Log in to the dedicated Lecturer portal (accounts provisioned by Administrator).
- Same browsing, reservation, borrowing, cancellation, history, and profile capabilities as students.

### Administrator
- Manage users (list/search/filter, create student/lecturer/admin accounts, activate/deactivate/suspend accounts).
- Full CRUD for laboratories and equipment (add, edit, search/filter, soft-deactivate, reactivate, and quick equipment stock quantity updates).
- Review, approve, or reject all laboratory and equipment booking requests with server-side conflict/stock rechecks and mandatory rejection reasons.
- Track currently borrowed and overdue equipment, and record actual return dates (immediately restoring available stock).
- View printable system reports and analytics generated directly from MySQL.

## Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Bootstrap 5, Bootstrap Icons
- **Backend:** Node.js, Express.js (RESTful API architecture)
- **Database:** MySQL 8.0+ (`mysql2` connection pooling, parameterized queries)
- **Security & Tooling:** `bcrypt`, `express-session` (HTTP-only cookies), `express-validator`, `helmet`, `cors`, `dotenv`, `nodemon`

## Project Structure

```text
.
├── frontend/
│   ├── index.html              # Public landing page
│   ├── about.html              # About the system
│   ├── login.html              # Unified login (Student, Lecturer, Admin)
│   ├── register.html           # Student self-registration
│   ├── student/                # Student portal (9 pages)
│   ├── lecturer/               # Lecturer portal (9 pages)
│   ├── admin/                  # Administrator portal (11 pages)
│   ├── css/styles.css          # USJ theme & responsive layout styles
│   ├── js/                     # Modular API, auth, layout & page scripts
│   └── assets/
├── backend/
│   ├── config/                 # MySQL pool & session config
│   ├── controllers/            # Auth, users, labs, equipment, bookings, dashboard, reports
│   ├── middleware/             # Auth/RBAC guards & centralized error handler
│   ├── models/                 # Parameterized MySQL data access modules
│   ├── routes/                 # RESTful Express routes
│   ├── validators/             # express-validator request schemas
│   ├── scripts/seedUsers.js    # Idempotent default user seeder
│   ├── tests/integration.test.js # Automated integration & conflict test suite
│   ├── package.json
│   └── server.js
├── database/
│   ├── schema.sql              # MySQL 8.0+ schema (university_lab_booking)
│   └── seed.sql                # Sample USJ laboratories & equipment
├── docs/
│   ├── TESTING.md              # Automated & live MySQL testing checklist
│   ├── GITHUB_WORKFLOW.md      # 3-member team GitHub collaboration guide
│   └── DEPLOYMENT.md           # Production deployment checklist
├── .env.example
├── .gitignore
└── README.md
```

## Local Setup

1. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` in the project root and set your MySQL credentials and a strong `SESSION_SECRET`.

3. **Create the MySQL schema and load sample data:**
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```

4. **Seed default user accounts (Admin, Lecturer, Student):**
   ```bash
   cd backend
   npm run seed:users
   ```
   Default development credentials (override via `SEED_*` in `.env` before running):
   - **Admin:** `admin@sjp.ac.lk` / `Admin@123`
   - **Lecturer:** `lecturer@sjp.ac.lk` / `Lecturer@123`
   - **Student:** `student@sjp.ac.lk` / `Student@123`

5. **Run the server:**
   ```bash
   cd backend
   npm run dev
   ```
   Open `http://localhost:3000/` in your browser. Health check: `http://localhost:3000/api/health`.

## Automated Testing

Run the integration test suite (no live MySQL required — uses an in-memory `db.query` mock):
```bash
cd backend
npm test
```
For live MySQL and manual desktop/mobile QA steps, see [docs/TESTING.md](docs/TESTING.md).

## API Endpoint Overview

### Health & Dashboard
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/api/health` | Public | Server & MySQL pool health check |
| `GET` | `/api/dashboard/public-summary` | Public | Aggregate counts for landing page |
| `GET` | `/api/dashboard/stats` | Authenticated | Role-specific dashboard statistics |

### Authentication & User Management
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/api/auth/register` | Public | Register a **student** account |
| `POST` | `/api/auth/login` | Public | Login for students, lecturers, and admins |
| `POST` | `/api/auth/logout` | Public | Destroy session & clear cookie |
| `GET` | `/api/auth/me` | Authenticated | Get current user profile |
| `PUT` | `/api/auth/me` | Authenticated | Update own name and department |
| `PATCH` | `/api/auth/password` | Authenticated | Change own password |
| `GET` | `/api/admin/users` | Admin only | List/filter/paginate users |
| `POST` | `/api/admin/users` | Admin only | Create student, lecturer, or admin account |
| `GET` | `/api/admin/users/:id` | Admin only | View a user's details |
| `PATCH` | `/api/admin/users/:id/status` | Admin only | Activate, deactivate, or suspend a user |
| `PATCH` | `/api/admin/users/:id/role` | Admin only | Update a user's role |

### Laboratories & Equipment
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/api/labs` | Authenticated | List/search/filter/paginate laboratories |
| `GET` | `/api/labs/departments` | Authenticated | List distinct departments |
| `GET` | `/api/labs/:id` | Authenticated | View laboratory details |
| `POST` | `/api/labs` | Admin only | Add laboratory |
| `PUT` | `/api/labs/:id` | Admin only | Update laboratory |
| `PATCH` | `/api/labs/:id/status` | Admin only | Update/reactivate laboratory status |
| `DELETE` | `/api/labs/:id` | Admin only | Soft-deactivate laboratory |
| `GET` | `/api/equipment` | Authenticated | List/search/filter/paginate equipment with live available stock |
| `GET` | `/api/equipment/categories` | Authenticated | List distinct categories |
| `GET` | `/api/equipment/:id` | Authenticated | View equipment details |
| `POST` | `/api/equipment` | Admin only | Add equipment |
| `PUT` | `/api/equipment/:id` | Admin only | Update equipment (validates qty >= borrowed) |
| `PATCH` | `/api/equipment/:id/status` | Admin only | Update/reactivate equipment status |
| `PATCH` | `/api/equipment/:id/quantity` | Admin only | Quick stock quantity update |
| `DELETE` | `/api/equipment/:id` | Admin only | Soft-deactivate equipment |

### Bookings, Approvals, Returns & Reports
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/api/lab-bookings/availability` | Authenticated | Approved slots for a lab & date |
| `POST` | `/api/lab-bookings` | Authenticated | Submit pending lab booking request |
| `GET` | `/api/lab-bookings/my` | Authenticated | List own lab bookings |
| `PATCH` | `/api/lab-bookings/:id/cancel` | Owner / Admin | Cancel pending lab booking |
| `GET` | `/api/admin/lab-bookings` | Admin only | List/filter/paginate all lab bookings |
| `GET` | `/api/admin/lab-bookings/:id` | Admin only | View lab booking details |
| `PATCH` | `/api/admin/lab-bookings/:id/approve` | Admin only | Approve (rechecks overlap conflicts) |
| `PATCH` | `/api/admin/lab-bookings/:id/reject` | Admin only | Reject (requires `rejection_reason`) |
| `GET` | `/api/equipment-bookings/availability` | Authenticated | Available stock for date range |
| `POST` | `/api/equipment-bookings` | Authenticated | Submit pending equipment borrowing request |
| `GET` | `/api/equipment-bookings/my` | Authenticated | List own equipment borrowings |
| `PATCH` | `/api/equipment-bookings/:id/cancel` | Owner / Admin | Cancel pending equipment borrowing |
| `GET` | `/api/admin/equipment-bookings` | Admin only | List/filter/paginate all equipment bookings |
| `GET` | `/api/admin/equipment-bookings/:id` | Admin only | View equipment booking details |
| `PATCH` | `/api/admin/equipment-bookings/:id/approve` | Admin only | Approve (rechecks available stock) |
| `PATCH` | `/api/admin/equipment-bookings/:id/reject` | Admin only | Reject (requires `rejection_reason`) |
| `PATCH` | `/api/admin/equipment-bookings/:id/return` | Admin only | Record actual return date & free stock |
| `GET` | `/api/reports/summary` | Admin only | Report totals, top resources, daily activity & overdue items |

## Security Highlights
- Password hashing with `bcrypt` (cost factor 12).
- Session regeneration on login/registration and HTTP-only session cookies.
- Strict backend-enforced authentication and role-based authorization (`requireAuth`, `requireRole`, `requirePageRole`).
- Parameterized SQL queries across all models (SQL injection protection).
- Helmet Content Security Policy (no inline scripts in frontend HTML).
- Centralized error handling hiding stack traces in production.

## Team Collaboration & Deployment
- [GitHub Collaboration Workflow](docs/GITHUB_WORKFLOW.md)
- [Production Deployment Checklist](docs/DEPLOYMENT.md)
- [Testing Guide](docs/TESTING.md)
