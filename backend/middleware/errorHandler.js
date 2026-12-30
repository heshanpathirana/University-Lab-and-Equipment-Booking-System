/**
 * Handle requests to unknown routes.
 */
function notFoundHandler(req, res, next) {
  if (req.originalUrl.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  }

  return res.status(404).json({
    success: false,
    message: 'Requested resource not found.',
  });
}

/**
 * Centralized error-handling middleware.
 * Never exposes sensitive details or stack traces in production.
 */
function errorHandler(err, req, res, next) {
  // Handle malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON payload.',
    });
  }

  // Map common MongoDB / Mongoose errors to clean HTTP responses
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'A record with this unique value already exists.',
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format.',
    });
  }

  if (err.name === 'ValidationError') {
    const firstError = Object.values(err.errors || {})[0];
    return res.status(400).json({
      success: false,
      message: (firstError && firstError.message) || 'Validation failed.',
    });
  }

  if (
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongoNetworkError' ||
    err.code === 'ECONNREFUSED'
  ) {
    return res.status(503).json({
      success: false,
      message: 'Database service is currently unavailable.',
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  const response = {
    success: false,
    message: statusCode >= 500 && isProd
      ? 'An unexpected server error occurred.'
      : err.message || 'Internal server error.',
  };

  if (!isProd && err.stack && statusCode >= 500) {
    response.stack = err.stack;
  }

  return res.status(statusCode).json(response);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
