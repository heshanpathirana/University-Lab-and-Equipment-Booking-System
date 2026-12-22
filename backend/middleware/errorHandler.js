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

  // Map common MySQL errors to clean HTTP responses
  const mysqlErrorMap = {
    ER_DUP_ENTRY: { status: 409, message: 'A record with this unique value already exists.' },
    ER_NO_REFERENCED_ROW_2: { status: 400, message: 'Referenced record does not exist.' },
    ER_ROW_IS_REFERENCED_2: { status: 409, message: 'Cannot delete record because it is referenced by existing bookings.' },
    ER_CHECK_CONSTRAINT_VIOLATED: { status: 400, message: 'One or more values violate database constraints.' },
    ER_ACCESS_DENIED_ERROR: { status: 500, message: 'Database authentication failed. Check server configuration.' },
    ER_BAD_DB_ERROR: { status: 500, message: 'Database does not exist. Run database/schema.sql first.' },
    ECONNREFUSED: { status: 503, message: 'Database service is currently unavailable.' },
  };

  if (err.code && mysqlErrorMap[err.code]) {
    const mapped = mysqlErrorMap[err.code];
    return res.status(mapped.status).json({
      success: false,
      message: mapped.message,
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
