# Production Deployment Checklist

## 1. Environment Variables
Set the following environment variables on your hosting platform (never commit `.env`):
- `NODE_ENV=production`
- `PORT=3000` (or platform-assigned port)
- `FRONTEND_ORIGIN=https://your-domain.edu.lk`
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=university_lab_booking`
- `DB_CONNECTION_LIMIT=10`
- `SESSION_SECRET` — generate a long cryptographically random secret:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

## 2. Database Preparation
- Create a dedicated MySQL user with least privilege (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) on `university_lab_booking` instead of using `root`.
- Run `database/schema.sql` and `database/seed.sql` (if initial sample resources are desired).
- Run `npm run seed:users` with custom `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` values, then change default passwords immediately.
- Schedule regular MySQL backups (`mysqldump`).

## 3. Express & Sessions in Production
- Serve the application behind HTTPS (e.g., Nginx, Caddy, or platform TLS).
- In `backend/server.js`, add `app.set('trust proxy', 1)` when running behind a reverse proxy so `cookie.secure: true` works properly over HTTPS.
- Replace the default `express-session` in-memory store with a persistent store (such as `express-mysql-session`) so logins survive restarts and scale across instances.

## 4. Running & Monitoring
- Install production dependencies:
  ```bash
  cd backend
  npm ci --omit=dev
  ```
- Start with a process manager (e.g., PM2):
  ```bash
  pm2 start server.js --name usj-lab-booking
  ```
- Point uptime checks at `GET /api/health` (returns `200` when both Express and MySQL are healthy, `503` if MySQL is unreachable).

## 5. Hosting Options
- **VPS (Ubuntu + Nginx + MySQL + PM2):** full control for university infrastructure.
- **Managed PaaS (Railway / Render / DigitalOcean App Platform):** connect the GitHub repository, set `backend/` as the root/start directory (`npm start`), and attach a managed MySQL 8 instance.
