// routes/vitalsRoutes.js
const router = require("express").Router();
const { body, query } = require("express-validator");
const { protect } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const {
  addVitals, getVitals, getLatestVitals,
  updateVitals, deleteVitals, getVitalsSummary,
} = require("../controllers/vitalsController");

// All vitals routes require authentication
router.use(protect);

const vitalsValidation = [
  body("heartRate")
    .optional()
    .isFloat({ min: 20, max: 300 })
    .withMessage("Heart rate must be between 20 and 300"),
  body("bloodPressure.systolic")
    .optional()
    .isFloat({ min: 50, max: 300 })
    .withMessage("Systolic BP must be between 50 and 300"),
  body("bloodPressure.diastolic")
    .optional()
    .isFloat({ min: 30, max: 200 })
    .withMessage("Diastolic BP must be between 30 and 200"),
  body("spo2")
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage("SpO2 must be between 0 and 100"),
  body("temperature")
    .optional()
    .isFloat({ min: 85, max: 115 })
    .withMessage("Temperature (°F) must be between 85 and 115"),
];

/**
 * @route  POST /api/vitals
 * @access Private
 * @body   { heartRate, bloodPressure, spo2, temperature, ... }
 * @res    { vitals, healthInterpretation }
 */
router.post("/", vitalsValidation, validate, addVitals);

/**
 * @route  GET /api/vitals
 * @access Private
 * @query  page, limit, from, to, patientId (doctor only)
 */
router.get("/", getVitals);

/**
 * @route  GET /api/vitals/summary
 * @access Private
 * @query  days (default 7), patientId (doctor only)
 */
router.get("/summary", getVitalsSummary);

/**
 * @route  GET /api/vitals/latest
 * @access Private
 * @query  patientId (doctor only)
 */
router.get("/latest", getLatestVitals);

/**
 * @route  PUT /api/vitals/:id
 * @access Private
 */
router.put("/:id", vitalsValidation, validate, updateVitals);

/**
 * @route  DELETE /api/vitals/:id
 * @access Private
 */
router.delete("/:id", deleteVitals);

module.exports = router;
