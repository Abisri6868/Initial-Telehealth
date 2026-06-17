// routes/telemedicineRoutes.js
const router  = require("express").Router();
const { body } = require("express-validator");
const { protect }   = require("../middleware/auth");
const { roleGuard } = require("../middleware/roleGuard");
const { validate }  = require("../middleware/validate");
const {
  createRoom, joinRoom, endRoom,
  saveChat, getRoom, getHistory,
} = require("../controllers/telemedicineController");

router.use(protect);

/**
 * @route  POST /api/telemedicine/rooms
 * @access Private – Doctor only
 * @body   { patientId, appointmentId? }
 */
router.post(
  "/rooms",
  roleGuard("doctor", "admin"),
  [
    body("patientId")
      .if((_, { req }) => !req.body.appointmentId)
      .notEmpty().withMessage("patientId is required when appointmentId is not provided")
      .isMongoId().withMessage("patientId must be a valid ID"),
  ],
  validate,
  createRoom
);

/**
 * @route  POST /api/telemedicine/rooms/:roomId/join
 * @access Private
 */
router.post("/rooms/:roomId/join", joinRoom);

/**
 * @route  PUT /api/telemedicine/rooms/:roomId/end
 * @access Private – Doctor only
 * @body   { summary?, prescriptions?, followUpRequired?, followUpDate? }
 */
router.put("/rooms/:roomId/end", roleGuard("doctor", "admin"), endRoom);

/**
 * @route  POST /api/telemedicine/rooms/:roomId/chat
 * @access Private
 * @body   { message }
 */
router.post(
  "/rooms/:roomId/chat",
  [body("message").trim().notEmpty().withMessage("Message cannot be empty")],
  validate,
  saveChat
);

/**
 * @route  GET /api/telemedicine/rooms/:roomId
 * @access Private – participants only
 */
router.get("/rooms/:roomId", getRoom);

/**
 * @route  GET /api/telemedicine/history
 * @access Private
 * @query  page, limit, status
 */
router.get("/history", getHistory);

module.exports = router;
