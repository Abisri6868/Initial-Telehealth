// middleware/errorHandler.js — Centralised error handling
const { error } = require("../utils/apiResponse");

/** 404 – Not Found */
const notFound = (req, res) => {
  error(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
};

/** Global error handler — catches all unhandled errors */
const errorHandler = (err, req, res, _next) => {
  console.error(`[ERROR] ${req.method} ${req.originalUrl}`, err);

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((e) => e.message);
    return error(res, 422, "Validation failed", messages);
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return error(res, 409, `${field} already exists`);
  }

  // Mongoose cast error (bad ObjectId)
  if (err.name === "CastError") {
    return error(res, 400, `Invalid value for field: ${err.path}`);
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    return error(res, 401, "Invalid token");
  }
  if (err.name === "TokenExpiredError") {
    return error(res, 401, "Token expired");
  }

  // Multer errors
  if (err.code === "LIMIT_FILE_SIZE") {
    return error(res, 413, `File too large. Max size: ${process.env.MAX_FILE_SIZE_MB || 10}MB`);
  }

  const statusCode = err.statusCode || err.status || 500;
  error(res, statusCode, err.message || "Internal server error");
};

module.exports = { notFound, errorHandler };
