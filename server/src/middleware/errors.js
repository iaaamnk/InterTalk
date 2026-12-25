// Creates an Error annotated with an HTTP status code for errorHandler.
export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Express 4 does not catch rejected promises automatically; forward them to errorHandler.
export const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Handles requests that do not match any registered Express route.
export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Centralized error handler that converts common Mongoose errors into clean HTTP responses.
export function errorHandler(err, req, res, next) {
  if (process.env.NODE_ENV !== 'test' && (!err.status || err.status >= 500)) console.error(err);
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map(e => e.message).join(', ') });
  }
  // MongoDB duplicate-key error (e.g. registering an email that already exists).
  if (err.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
  if (err.name === 'CastError') {
    const message = err.path === '_id' ? 'Invalid record ID.' : `Invalid value for ${err.path}.`;
    return res.status(400).json({ message });
  }
  return res.status(err.status || 500).json({ message: err.message || 'Something went wrong. Please try again.' });
}
