// routes/emergencyRoutes.js
const router  = require("express").Router();
const { body } = require("express-validator");
const { protect }   = require("../middleware/auth");
const { roleGuard } = require("../middleware/roleGuard");
const { validate }  = require("../middleware/validate");
const {
  createAlert, getAlerts, getAlertById,
  acknowledgeAlert, resolveAlert, getMyHistory,
} = require("../controllers/emergencyController");

router.use(protect);

const alertValidation = [
  body("message")
    .trim().notEmpty().withMessage("Emergency message is required")
    .isLength({ max: 1000 }).withMessage("Message cannot exceed 1000 characters"),
  body("type")
    .optional()
    .isIn(["cardiac", "respiratory", "fall", "stroke", "other"])
    .withMessage("Invalid emergency type"),
  body("severity")
    .optional()
    .isIn(["low", "medium", "high", "critical"])
    .withMessage("Severity must be: low | medium | high | critical"),
];

/**
 * @route  GET /api/emergency/history
 * @access Private – Patient: own history
 * @query  page, limit
 */
router.get("/history", roleGuard("patient", "admin"), getMyHistory);

/**
 * @route  POST /api/emergency
 * @access Private – Patient only
 * @body   { message, type?, severity?, location?, vitalsAtAlert?, assignedDoctorId? }
 */
router.post(
  "/",
  roleGuard("patient", "admin"),
  alertValidation,
  validate,
  createAlert
);

/**
 * @route  GET /api/emergency
 * @access Private
 * @query  page, limit, status, severity
 */
router.get("/", getAlerts);

/**
 * @route  GET /api/emergency/:id
 * @access Private
 */
router.get("/:id", getAlertById);

/**
 * @route  PUT /api/emergency/:id/acknowledge
 * @access Private – Doctor only
 */
router.put("/:id/acknowledge", roleGuard("doctor", "admin"), acknowledgeAlert);

/**
 * @route  PUT /api/emergency/:id/resolve
 * @access Private – Doctor only
 * @body   { notes?, falseAlarm? }
 */
router.put("/:id/resolve", roleGuard("doctor", "admin"), resolveAlert);

module.exports = router;
