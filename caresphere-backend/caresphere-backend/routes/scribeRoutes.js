// routes/scribeRoutes.js
const router  = require("express").Router();
const { body } = require("express-validator");
const { protect }  = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const {
  addLine, addBulkLines, getTranscript,
  generateSummary, updateSummary, getTranscriptHistory,
} = require("../controllers/scribeController");

router.use(protect);

const lineValidation = [
  body("speaker").trim().notEmpty().withMessage("speaker is required"),
  body("text").trim().notEmpty().withMessage("text is required")
    .isLength({ max: 2000 }).withMessage("Line text cannot exceed 2000 characters"),
  body("role")
    .optional()
    .isIn(["doctor", "patient", "system", "ai"])
    .withMessage("role must be: doctor | patient | system | ai"),
];

/**
 * @route  GET /api/scribe/history
 * @access Private
 * @query  page, limit
 */
router.get("/history", getTranscriptHistory);

/**
 * @route  GET /api/scribe/:consultationId
 * @access Private – participants only
 */
router.get("/:consultationId", getTranscript);

/**
 * @route  POST /api/scribe/:consultationId/lines
 * @access Private
 * @body   { speaker, text, role?, confidence? }
 */
router.post("/:consultationId/lines", lineValidation, validate, addLine);

/**
 * @route  POST /api/scribe/:consultationId/bulk
 * @access Private
 * @body   { lines: [{ speaker, text, role, timestamp? }] }
 */
router.post(
  "/:consultationId/bulk",
  [body("lines").isArray({ min: 1 }).withMessage("lines must be a non-empty array")],
  validate,
  addBulkLines
);

/**
 * @route  POST /api/scribe/:consultationId/summarise
 * @access Private
 */
router.post("/:consultationId/summarise", generateSummary);

/**
 * @route  PUT /api/scribe/:consultationId/summary
 * @access Private – Doctor only
 * @body   { chiefComplaint?, diagnosis?, treatmentPlan?, medications?, followUpPlan? }
 */
router.put("/:consultationId/summary", updateSummary);

module.exports = router;
