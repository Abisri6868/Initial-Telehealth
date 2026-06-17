// routes/appointmentRoutes.js
const router  = require("express").Router();
const { body } = require("express-validator");
const { protect }   = require("../middleware/auth");
const { roleGuard } = require("../middleware/roleGuard");
const { validate }  = require("../middleware/validate");
const {
  bookAppointment, getAppointments, getAppointmentById,
  confirmAppointment, cancelAppointment, completeAppointment,
  getAvailableSlots,
} = require("../controllers/appointmentController");

router.use(protect);

const bookValidation = [
  body("doctorId")
    .notEmpty().withMessage("doctorId is required")
    .isMongoId().withMessage("doctorId must be a valid ID"),
  body("date")
    .notEmpty().withMessage("date is required")
    .isISO8601().withMessage("date must be a valid ISO 8601 date"),
  body("startTime")
    .notEmpty().withMessage("startTime is required")
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage("startTime must be HH:MM (24-hr)"),
  body("reason")
    .trim().notEmpty().withMessage("Reason for appointment is required")
    .isLength({ max: 500 }).withMessage("Reason cannot exceed 500 characters"),
  body("type")
    .optional()
    .isIn(["telemedicine", "in-person", "follow-up", "emergency"])
    .withMessage("Invalid appointment type"),
];

/**
 * @route  GET /api/appointments/slots/:doctorId
 * @access Private
 * @query  date (YYYY-MM-DD)
 */
router.get("/slots/:doctorId", getAvailableSlots);

/**
 * @route  POST /api/appointments
 * @access Private – Patient only
 */
router.post(
  "/",
  roleGuard("patient", "admin"),
  bookValidation,
  validate,
  bookAppointment
);

/**
 * @route  GET /api/appointments
 * @access Private
 * @query  page, limit, status, type, from, to, upcoming
 */
router.get("/", getAppointments);

/**
 * @route  GET /api/appointments/:id
 * @access Private – participants only
 */
router.get("/:id", getAppointmentById);

/**
 * @route  PUT /api/appointments/:id/confirm
 * @access Private – Doctor only
 */
router.put("/:id/confirm", roleGuard("doctor", "admin"), confirmAppointment);

/**
 * @route  PUT /api/appointments/:id/cancel
 * @access Private – patient or doctor
 * @body   { reason? }
 */
router.put("/:id/cancel", cancelAppointment);

/**
 * @route  PUT /api/appointments/:id/complete
 * @access Private – Doctor only
 */
router.put("/:id/complete", roleGuard("doctor", "admin"), completeAppointment);

module.exports = router;
