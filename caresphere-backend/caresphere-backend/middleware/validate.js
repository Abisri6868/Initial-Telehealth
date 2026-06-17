// middleware/validate.js — express-validator result check
const { validationResult } = require("express-validator");
const { error } = require("../utils/apiResponse");

/**
 * Run after express-validator chain.
 * Returns 422 with all field errors if validation fails.
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return error(res, 422, "Validation failed", errors.array());
  }
  next();
};

module.exports = { validate };
