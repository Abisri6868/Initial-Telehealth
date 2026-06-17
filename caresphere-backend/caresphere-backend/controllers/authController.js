// controllers/authController.js — Register, Login, Me, Refresh
const User = require("../models/User");
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require("../utils/generateToken");
const { success, error } = require("../utils/apiResponse");

// ── Helpers ───────────────────────────────────────────────────
const sanitiseUser = (user) => {
  const obj = user.toObject({ virtuals: true });
  delete obj.password;
  delete obj.refreshToken;
  return obj;
};

// ────────────────────────────────────────────────────────────────
// POST /api/auth/register
// ────────────────────────────────────────────────────────────────
const register = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, role, phone, dateOfBirth, gender, specialty } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return error(res, 409, "Email is already registered");

    const user = await User.create({
      firstName, lastName, email, password,
      role: role || "patient",
      phone, dateOfBirth, gender, specialty,
    });

    const accessToken  = generateAccessToken({ id: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ id: user._id, role: user.role });

    // Persist refresh token hash
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return success(res, 201, "Account created successfully", {
      user: sanitiseUser(user),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/auth/login
// ────────────────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password +refreshToken");
    if (!user || !(await user.comparePassword(password))) {
      return error(res, 401, "Invalid email or password");
    }

    if (!user.isActive) return error(res, 403, "Account has been deactivated");

    const accessToken  = generateAccessToken({ id: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ id: user._id, role: user.role });

    user.lastLogin    = new Date();
    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return success(res, 200, "Login successful", {
      user: sanitiseUser(user),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/auth/me
// ────────────────────────────────────────────────────────────────
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return error(res, 404, "User not found");
    return success(res, 200, "Profile retrieved", sanitiseUser(user));
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/auth/me  — update own profile
// ────────────────────────────────────────────────────────────────
const updateMe = async (req, res, next) => {
  try {
    const FORBIDDEN = ["password", "email", "role", "refreshToken"];
    FORBIDDEN.forEach((f) => delete req.body[f]);

    const user = await User.findByIdAndUpdate(req.user.id, req.body, {
      new: true, runValidators: true,
    });

    return success(res, 200, "Profile updated", sanitiseUser(user));
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/auth/refresh-token
// ────────────────────────────────────────────────────────────────
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return error(res, 400, "Refresh token required");

    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.id).select("+refreshToken");

    if (!user || user.refreshToken !== token) {
      return error(res, 401, "Invalid or expired refresh token");
    }

    const newAccessToken  = generateAccessToken({ id: user._id, role: user.role });
    const newRefreshToken = generateRefreshToken({ id: user._id, role: user.role });

    user.refreshToken = newRefreshToken;
    await user.save({ validateBeforeSave: false });

    return success(res, 200, "Token refreshed", {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ────────────────────────────────────────────────────────────────
const logout = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user.id, { refreshToken: null });
    return success(res, 200, "Logged out successfully");
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe, updateMe, refreshToken, logout };
