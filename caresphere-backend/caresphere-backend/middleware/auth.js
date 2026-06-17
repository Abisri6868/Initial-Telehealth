// middleware/auth.js — JWT authentication guard
const jwt = require("jsonwebtoken");
const { error } = require("../utils/apiResponse");

/**
 * Protect routes — verifies the Bearer JWT token.
 * Attaches decoded payload to req.user.
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return error(res, 401, "No authentication token provided");
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "CareSphere",
      audience: "caresphere-client",
    });
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return error(res, 401, "Token has expired. Please log in again.");
    }
    return error(res, 401, "Invalid authentication token");
  }
};

module.exports = { protect };
