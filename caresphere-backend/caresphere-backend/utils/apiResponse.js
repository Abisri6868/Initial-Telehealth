// utils/apiResponse.js — Standardised API response helpers

/**
 * Send a success response.
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {*} data
 * @param {object} meta  – optional pagination / extra info
 */
const success = (res, statusCode = 200, message = "Success", data = null, meta = null) => {
  const payload = { success: true, message };
  if (data !== null) payload.data = data;
  if (meta !== null) payload.meta = meta;
  return res.status(statusCode).json(payload);
};

/**
 * Send an error response.
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {*} errors  – validation errors or extra context
 */
const error = (res, statusCode = 500, message = "Internal Server Error", errors = null) => {
  const payload = { success: false, message };
  if (errors !== null) payload.errors = errors;
  return res.status(statusCode).json(payload);
};

/**
 * Build pagination meta object.
 */
const paginate = (page, limit, total) => ({
  currentPage: page,
  totalPages: Math.ceil(total / limit),
  totalItems: total,
  itemsPerPage: limit,
});

module.exports = { success, error, paginate };
