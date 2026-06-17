// middleware/roleGuard.js — Role-based access control
const { error } = require("../utils/apiResponse");

/**
 * Restrict route access to specific roles.
 * Usage: roleGuard("doctor")  or  roleGuard("patient", "doctor")
 */
const roleGuard = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return error(res, 401, "Unauthenticated");
  }

  if (!allowedRoles.includes(req.user.role)) {
    return error(
      res,
      403,
      `Access denied. Allowed roles: ${allowedRoles.join(", ")}`
    );
  }

  next();
};

module.exports = { roleGuard };
