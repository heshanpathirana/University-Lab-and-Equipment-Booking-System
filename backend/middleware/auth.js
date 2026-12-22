const userModel = require('../models/userModel');
const { SESSION_COOKIE_NAME } = require('../config/session');

/**
 * Helper to destroy the current session and clear the session cookie.
 */
function destroySession(req, res) {
  return new Promise((resolve) => {
    if (!req.session) {
      res.clearCookie(SESSION_COOKIE_NAME);
      return resolve();
    }
    req.session.destroy(() => {
      res.clearCookie(SESSION_COOKIE_NAME);
      resolve();
    });
  });
}

/**
 * Middleware: require an authenticated user with an active account.
 * Re-checks the database so role/status changes take effect immediately.
 */
async function requireAuth(req, res, next) {
  try {
    const userId = req.session && req.session.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const user = await userModel.findById(userId);
    if (!user) {
      await destroySession(req, res);
      return res.status(401).json({
        success: false,
        message: 'Your session is no longer valid. Please log in again.',
      });
    }

    if (user.account_status !== 'active') {
      await destroySession(req, res);
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.account_status}. Please contact an administrator.`,
      });
    }

    // Keep session role synced with latest database value
    req.session.role = user.role;
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Middleware factory: enforce role-based access control on API endpoints.
 * Must be placed after requireAuth.
 *
 * @param {...string} allowedRoles
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to perform this action.',
      });
    }

    return next();
  };
}

/**
 * Map a user role to its default dashboard path.
 *
 * @param {string} role
 * @returns {string}
 */
function getDashboardPath(role) {
  switch (role) {
    case 'admin':
      return '/admin/dashboard.html';
    case 'lecturer':
      return '/lecturer/dashboard.html';
    case 'student':
    default:
      return '/student/dashboard.html';
  }
}

/**
 * Middleware factory: protect server-served HTML pages under /student, /lecturer, /admin.
 * API endpoints always enforce requireAuth + requireRole independently.
 *
 * @param {...string} allowedRoles
 */
function requirePageRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      const userId = req.session && req.session.userId;
      if (!userId) {
        return res.redirect('/login.html');
      }

      const user = await userModel.findById(userId);
      if (!user || user.account_status !== 'active') {
        await destroySession(req, res);
        return res.redirect('/login.html');
      }

      if (!allowedRoles.includes(user.role)) {
        return res.redirect(getDashboardPath(user.role));
      }

      req.user = user;
      return next();
    } catch (err) {
      // If DB is temporarily unreachable, fail closed back to login
      return res.redirect('/login.html');
    }
  };
}

module.exports = {
  destroySession,
  requireAuth,
  requireRole,
  requirePageRole,
  getDashboardPath,
};
