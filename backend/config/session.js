const session = require('express-session');

const SESSION_COOKIE_NAME = 'usj.lab.sid';
const isProduction = process.env.NODE_ENV === 'production';

function createSessionMiddleware() {
  const secret = process.env.SESSION_SECRET;

  if (!secret && isProduction) {
    throw new Error('SESSION_SECRET environment variable must be set in production.');
  }

  return session({
    name: SESSION_COOKIE_NAME,
    secret: secret || 'dev-only-change-this-session-secret',
    resave: false,
    saveUninitialized: false,
    rolling: true,
    proxy: isProduction,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: Number(process.env.SESSION_MAX_AGE_MS) || 24 * 60 * 60 * 1000, // 24 hours
    },
  });
}

module.exports = {
  SESSION_COOKIE_NAME,
  createSessionMiddleware,
};
