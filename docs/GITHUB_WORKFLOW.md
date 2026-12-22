# GitHub Collaboration Workflow (3-Member Team)

## Suggested Role Split

- **Member 1 — Frontend & UI:** `frontend/`, responsive Bootstrap 5 layouts, accessibility, desktop/mobile polish.
- **Member 2 — Backend, Auth & APIs:** `backend/server.js`, authentication, RBAC middleware, validators, REST APIs.
- **Member 3 — Database & Booking Integration:** `database/`, models, booking conflict/stock checks, reporting queries, seed scripts.

## Branching Strategy

- `main` — stable, tested, demo-ready code only (protect against direct pushes).
- `develop` — shared integration branch (optional for larger teams).
- Feature branches per task:
  - `feat/auth-login`
  - `feat/lab-equipment-crud`
  - `feat/booking-workflows`
  - `fix/booking-overlap-check`
  - `docs/readme-deployment`

## Standard Workflow

1. Create a GitHub Issue describing the task and assign the owner.
2. Pull the latest `main` and branch off:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/your-task-name
   ```
3. Commit with clear, meaningful messages:
   ```bash
   git add .
   git commit -m "feat(bookings): prevent overlapping lab approvals"
   ```
4. Push and open a Pull Request (PR) linked to the Issue (`Closes #12`).
5. Run `npm test` inside `backend/` before approving and merging the PR.
6. Delete the feature branch after merge and pull `main`.

## Rules

- Never commit `.env`, database dumps containing real passwords, or `node_modules/`.
- Each member should commit and push from their own GitHub account.
