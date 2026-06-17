// routes/authRoutes.js
const router = require("express").Router();
const { body } = require("express-validator");
const { protect } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const {
  register, login, getMe, updateMe, refreshToken, logout,
} = require("../controllers/authController");

// ── Validation chains ─────────────────────────────────────────
const registerValidation = [
  body("firstName").trim().notEmpty().withMessage("First name is required"),
  body("lastName").trim().notEmpty().withMessage("Last name is required"),
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password")
    .isLength({ min: 8 }).withMessage("Password must be at least 8 characters")
    .matches(/\d/).withMessage("Password must contain a number"),
  body("role")
    .optional()
    .isIn(["patient", "doctor"]).withMessage("Role must be patient or doctor"),
];

const loginValidation = [
  body("email").isEmail().normalizeEmail().withMessage("Valid email is required"),
  body("password").notEmpty().withMessage("Password is required"),
];

// ── Routes ────────────────────────────────────────────────────
/**
 * @route  POST /api/auth/register
 * @access Public
 * @body   { firstName, lastName, email, password, role?, phone?, specialty? }
 * @res    { user, accessToken, refreshToken }
 */
router.post("/register", registerValidation, validate, register);

/**
 * @route  POST /api/auth/login
 * @access Public
 * @body   { email, password }
 * @res    { user, accessToken, refreshToken }
 */
router.post("/login", loginValidation, validate, login);

/**
 * @route  POST /api/auth/refresh-token
 * @access Public
 * @body   { refreshToken }
 */
router.post("/refresh-token", refreshToken);

// Protected routes
router.use(protect);

/**
 * @route  GET /api/auth/me
 * @access Private
 */
router.get("/me", getMe);

/**
 * @route  PUT /api/auth/me
 * @access Private
 */
router.put("/me", updateMe);

/**
 * @route  POST /api/auth/logout
 * @access Private
 */
router.post("/logout", logout);

module.exports = router;
