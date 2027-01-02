const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

// Load environment variables from project root
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { pool, testConnection } = require('./config/db');
const { createSessionMiddleware } = require('./config/session');
const { requirePageRole } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const labRoutes = require('./routes/labRoutes');
const equipmentRoutes = require('./routes/equipmentRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const labBookingRoutes = require('./routes/labBookingRoutes');
const equipmentBookingRoutes = require('./routes/equipmentBookingRoutes');
const adminBookingRoutes = require('./routes/adminBookingRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_DIR = path.resolve(__dirname, '../frontend');

// Trust the first reverse proxy (Railway / Render / Nginx) so HTTPS secure cookies work in production
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers (configured to allow Bootstrap 5 CDN and Google Fonts)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
      },
    },
  })
);

// Cross-origin configuration
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || `http://localhost:${PORT}`,
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Session middleware (HTTP-only cookie, server-side session)
app.use(createSessionMiddleware());

// Health check endpoint (verifies Express server and MySQL pool)
app.get('/api/health', async (req, res, next) => {
  try {
    const dbStatus = await testConnection();
    const httpStatus = dbStatus.connected ? 200 : 503;

    return res.status(httpStatus).json({
      success: dbStatus.connected,
      service: 'University Lab and Equipment Booking Management System API',
      status: dbStatus.connected ? 'ok' : 'degraded',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

// Feature API routes
app.use('/api/auth', authRoutes);
app.use('/api/admin/users', userRoutes);
app.use('/api/labs', labRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/lab-bookings', labBookingRoutes);
app.use('/api/equipment-bookings', equipmentBookingRoutes);
app.use('/api/admin', adminBookingRoutes);
app.use('/api/reports', reportRoutes);

// Protect role-specific HTML directories before serving static files
app.use('/student', requirePageRole('student'), express.static(path.join(FRONTEND_DIR, 'student')));
app.use('/lecturer', requirePageRole('lecturer'), express.static(path.join(FRONTEND_DIR, 'lecturer')));
app.use('/admin', requirePageRole('admin'), express.static(path.join(FRONTEND_DIR, 'admin')));

// Serve public static frontend files
app.use(express.static(FRONTEND_DIR));

// Root route handler before landing page is built
app.get('/', (req, res) => {
  const indexPath = path.join(FRONTEND_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }

  return res.status(200).json({
    success: true,
    message: 'University Lab and Equipment Booking Management System API is running.',
    health: '/api/health',
  });
});

// 404 and centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

let server;

async function startServer() {
  server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });

  const dbStatus = await testConnection();
  if (dbStatus.connected) {
    console.log(`MySQL connected successfully (database: ${dbStatus.database})`);
  } else {
    console.warn(
      `MySQL connection warning: unable to reach database "${dbStatus.database}" (${dbStatus.error}).`
    );
    console.warn('Configure .env and import database/schema.sql to enable database persistence.');
  }
}

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      try {
        await pool.end();
        console.log('MySQL pool closed.');
      } catch (err) {
        console.error('Error closing MySQL pool:', err.message);
      }
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (require.main === module) {
  startServer();
}

module.exports = app;
