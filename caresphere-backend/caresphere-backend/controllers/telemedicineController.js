// controllers/telemedicineController.js — Video rooms & consultation logs
const { v4: uuidv4 } = require("uuid");
const Consultation = require("../models/Consultation");
const Appointment  = require("../models/Appointment");
const { success, error, paginate } = require("../utils/apiResponse");
const { notifyUser, notifyRoom } = require("../services/notificationService");

// ────────────────────────────────────────────────────────────────
// POST /api/telemedicine/rooms
// Create a new telemedicine room (doctor creates, linked to appointment)
// ────────────────────────────────────────────────────────────────
const createRoom = async (req, res, next) => {
  try {
    const { appointmentId, patientId } = req.body;

    let patient = patientId;
    let appointment = null;

    // Link to appointment if provided
    if (appointmentId) {
      appointment = await Appointment.findById(appointmentId);
      if (!appointment) return error(res, 404, "Appointment not found");
      patient = appointment.patient;

      // Update appointment with room reference
      appointment.status = "confirmed";
    }

    if (!patient) return error(res, 400, "patientId is required");

    const roomId = `CS-${uuidv4().split("-")[0].toUpperCase()}`;

    const consultation = await Consultation.create({
      roomId,
      appointment: appointmentId || undefined,
      patient,
      doctor: req.user.id,
    });

    if (appointment) {
      appointment.roomId = roomId;
      await appointment.save();
    }

    // Notify patient
    notifyUser(String(patient), "room-created", {
      roomId,
      consultationId: consultation._id,
      message: "Your doctor has opened the telemedicine room. You can join now.",
    });

    await consultation.populate([
      { path: "patient", select: "firstName lastName" },
      { path: "doctor",  select: "firstName lastName specialty" },
    ]);

    return success(res, 201, "Telemedicine room created", consultation);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/telemedicine/rooms/:roomId/join
// Patient or doctor joins a room — validates access
// ────────────────────────────────────────────────────────────────
const joinRoom = async (req, res, next) => {
  try {
    const { roomId } = req.params;
    const consultation = await Consultation.findOne({ roomId })
      .populate("patient", "firstName lastName")
      .populate("doctor",  "firstName lastName specialty");

    if (!consultation) return error(res, 404, "Room not found");

    const isParticipant =
      String(consultation.patient._id) === req.user.id ||
      String(consultation.doctor._id)  === req.user.id;

    if (!isParticipant) return error(res, 403, "You are not a participant of this room");

    if (consultation.status === "completed") {
      return error(res, 400, "This consultation has already ended");
    }

    // Mark as active on first join
    if (consultation.status === "waiting") {
      consultation.status    = "active";
      consultation.startedAt = new Date();
      await consultation.save();
    }

    // Notify the other participant
    const otherId =
      req.user.id === String(consultation.patient._id)
        ? consultation.doctor._id
        : consultation.patient._id;

    notifyUser(String(otherId), "participant-joined", {
      roomId,
      name: `${req.user.firstName || ""} ${req.user.lastName || ""}`.trim(),
    });

    return success(res, 200, "Joined room successfully", {
      roomId,
      consultationId: consultation._id,
      status:  consultation.status,
      patient: consultation.patient,
      doctor:  consultation.doctor,
    });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/telemedicine/rooms/:roomId/end
// End the consultation session
// ────────────────────────────────────────────────────────────────
const endRoom = async (req, res, next) => {
  try {
    const consultation = await Consultation.findOne({ roomId: req.params.roomId });
    if (!consultation) return error(res, 404, "Room not found");

    if (consultation.status === "completed") {
      return error(res, 400, "Room already ended");
    }

    consultation.status  = "completed";
    consultation.endedAt = new Date();
    consultation.duration = consultation.startedAt
      ? Math.round((consultation.endedAt - consultation.startedAt) / 1000)
      : 0;

    if (req.body.summary)       consultation.summary       = req.body.summary;
    if (req.body.prescriptions) consultation.prescriptions = req.body.prescriptions;
    if (req.body.followUpRequired !== undefined) {
      consultation.followUpRequired = req.body.followUpRequired;
    }
    if (req.body.followUpDate) consultation.followUpDate = req.body.followUpDate;

    await consultation.save();

    notifyRoom(req.params.roomId, "room-ended", {
      roomId: req.params.roomId,
      duration: consultation.duration,
    });

    return success(res, 200, "Consultation ended", consultation);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/telemedicine/rooms/:roomId/chat
// Store a chat message in the consultation log
// ────────────────────────────────────────────────────────────────
const saveChat = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message) return error(res, 400, "Message content is required");

    const consultation = await Consultation.findOne({ roomId: req.params.roomId });
    if (!consultation) return error(res, 404, "Room not found");

    const chatEntry = {
      sender:     req.user.id,
      senderRole: req.user.role,
      message,
    };

    consultation.chatLog.push(chatEntry);
    await consultation.save();

    return success(res, 201, "Message saved", chatEntry);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/telemedicine/rooms/:roomId
// Full consultation detail + chat log
// ────────────────────────────────────────────────────────────────
const getRoom = async (req, res, next) => {
  try {
    const consultation = await Consultation.findOne({ roomId: req.params.roomId })
      .populate("patient", "firstName lastName dateOfBirth bloodGroup")
      .populate("doctor",  "firstName lastName specialty")
      .populate("chatLog.sender", "firstName lastName role");

    if (!consultation) return error(res, 404, "Room not found");

    const isParticipant =
      String(consultation.patient._id) === req.user.id ||
      String(consultation.doctor._id)  === req.user.id ||
      req.user.role === "admin";

    if (!isParticipant) return error(res, 403, "Access denied");

    return success(res, 200, "Consultation retrieved", consultation);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/telemedicine/history
// List past consultations for the current user
// ────────────────────────────────────────────────────────────────
const getHistory = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;

    const filter =
      req.user.role === "doctor"
        ? { doctor: req.user.id }
        : { patient: req.user.id };

    if (req.query.status) filter.status = req.query.status;

    const [consultations, total] = await Promise.all([
      Consultation.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("patient", "firstName lastName")
        .populate("doctor",  "firstName lastName specialty")
        .select("-chatLog"), // exclude heavy chat log in list view
      Consultation.countDocuments(filter),
    ]);

    return success(res, 200, "Consultation history retrieved", consultations, paginate(page, limit, total));
  } catch (err) {
    next(err);
  }
};

module.exports = { createRoom, joinRoom, endRoom, saveChat, getRoom, getHistory };
