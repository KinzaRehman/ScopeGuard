import { env } from '../config/env.js';

export function notFound(req, res, next) {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.status = 404;
  next(err);
}

export function errorHandler(err, req, res, next) {
  const status = err.status || 400;
  const payload = { error: { message: err.message || 'Something went wrong' } };
  if (env.nodeEnv !== 'production') {
    payload.error.status = status;
  }
  // Never include a stack trace in production.
  res.status(status).json(payload);
}

export default { notFound, errorHandler };
