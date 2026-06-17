// routes/ehrRoutes.js
const router  = require("express").Router();
const { body } = require("express-validator");
const { protect }   = require("../middleware/auth");
const { roleGuard } = require("../middleware/roleGuard");
const { validate }  = require("../middleware/validate");
const { upload, uploadTo } = require("../middleware/upload");
const {
  createRecord, getRecords, getRecordById,
  updateRecord, uploadAttachment, deleteAttachment, deleteRecord,
} = require("../controllers/ehrController");

router.use(protect);

const recordValidation = [
  body("patientId")
    .notEmpty().withMessage("patientId is required")
    .isMongoId().withMessage("patientId must be a valid ID"),
  body("chiefComplaint")
    .trim().notEmpty().withMessage("Chief complaint is required")
    .isLength({ max: 500 }).withMessage("Chief complaint cannot exceed 500 characters"),
  body("visitType")
    .optional()
    .isIn(["in-person", "telemedicine", "follow-up", "emergency"])
    .withMessage("Invalid visit type"),
];

/**
 * @route  POST /api/ehr
 * @access Private – Doctor only
 */
router.post(
  "/",
  roleGuard("doctor", "admin"),
  recordValidation,
  validate,
  createRecord
);

/**
 * @route  GET /api/ehr
 * @access Private
 * @query  page, limit, visitType, from, to, patientId, tag
 */
router.get("/", getRecords);

/**
 * @route  GET /api/ehr/:id
 * @access Private – record owner or attending doctor
 */
router.get("/:id", getRecordById);

/**
 * @route  PUT /api/ehr/:id
 * @access Private – Doctor only
 */
router.put(
  "/:id",
  roleGuard("doctor", "admin"),
  updateRecord
);

/**
 * @route  POST /api/ehr/:id/attachments
 * @access Private
 * @form   multipart/form-data — field: "report"
 */
router.post(
  "/:id/attachments",
  uploadTo("reports"),
  upload.single("report"),
  uploadAttachment
);

/**
 * @route  DELETE /api/ehr/:id/attachments/:attachmentId
 * @access Private
 */
router.delete("/:id/attachments/:attachmentId", deleteAttachment);

/**
 * @route  DELETE /api/ehr/:id
 * @access Private – Doctor only
 */
router.delete("/:id", roleGuard("doctor", "admin"), deleteRecord);

module.exports = router;
