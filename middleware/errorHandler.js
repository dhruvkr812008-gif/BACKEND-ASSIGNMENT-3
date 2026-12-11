const ApiError = require('../utils/ApiError');

/**
 * Handles requests that match no registered Express route.
 */
const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Central Express error-handling middleware translating Mongoose and operational errors
 * into consistent JSON error responses.
 */
const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for field '${err.path}'`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || {});
    message = `Duplicate value for ${duplicateFields.join(', ') || 'unique field'}`;
    details = duplicateFields.map((field) => ({
      field,
      value: err.keyValue ? err.keyValue[field] : undefined,
    }));
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request body';
  }

  const payload = {
    success: false,
    message,
  };

  if (details) {
    payload.details = details;
  }

  if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};

module.exports = { notFoundHandler, errorHandler };
