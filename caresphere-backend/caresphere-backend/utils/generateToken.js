// utils/generateToken.js — JWT token generation
const jwt = require("jsonwebtoken");

/**
 * Generate a signed JWT access token.
 * @param {object} payload  – usually { id, role }
 * @returns {string}
 */
const generateAccessToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    issuer: "CareSphere",
    audience: "caresphere-client",
  });

/**
 * Generate a refresh token (longer-lived).
 * @param {object} payload
 * @returns {string}
 */
const generateRefreshToken = (payload) =>
  jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
    issuer: "CareSphere",
    audience: "caresphere-client",
  });

/**
 * Verify a refresh token.
 * @param {string} token
 * @returns {object}
 */
const verifyRefreshToken = (token) =>
  jwt.verify(token, process.env.JWT_REFRESH_SECRET, {
    issuer: "CareSphere",
    audience: "caresphere-client",
  });

module.exports = { generateAccessToken, generateRefreshToken, verifyRefreshToken };
