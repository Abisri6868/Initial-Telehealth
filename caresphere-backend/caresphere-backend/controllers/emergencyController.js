// controllers/emergencyController.js — Emergency SOS
const EmergencyAlert = require("../models/EmergencyAlert");
const User           = require("../models/User");
const { success, error, paginate } = require("../utils/apiResponse");
const { broadcastEmergency, notifyUser } = require("../services/notificationService");

// ────────────────────────────────────────────────────────────────
// POST /api/emergency
// Patient triggers an SOS alert
// ────────────────────────────────────────────────────────────────
const createAlert = async (req, res, next) => {
  try {
    const {
      type, severity, message,
      location, vitalsAtAlert, assignedDoctorId,
    } = req.body;

    // Auto-assign first available doctor if none specified
    let doctorId = assignedDoctorId;
    if (!doctorId) {
      const doc = await User.findOne({ role: "doctor", isActive: true });
      if (doc) doctorId = doc._id;
    }

    const alert = await EmergencyAlert.create({
      patient:         req.user.id,
      assignedDoctor:  doctorId,
      type:            type     || "other",
      severity:        severity || "high",
      message:         message  || "Patient requires immediate assistance",
      location,
      vitalsAtAlert,
      notificationsSent: [],
    });

    await alert.populate([
      { path: "patient",         select: "firstName lastName phone emergencyContact" },
      { path: "assignedDoctor",  select: "firstName lastName specialty phone" },
    ]);

    // 1. Broadcast via Socket.IO to ALL connected users (especially doctors)
    broadcastEmergency({
      alertId:   alert._id,
      patientId: req.user.id,
      patient: `${alert.patient.firstName} ${alert.patient.lastName}`,
      type,
      severity:  alert.severity,
      message:   alert.message,
      location,
    });

    // 2. Direct notify assigned doctor
    if (doctorId) {
      notifyUser(String(doctorId), "emergency-assigned", {
        alertId: alert._id,
        patient: `${alert.patient.firstName} ${alert.patient.lastName}`,
        severity: alert.severity,
        message,
      });
    }

    // Track socket notification
    alert.notificationsSent.push({
      channel:   "socket",
      sentAt:    new Date(),
      recipient: "broadcast",
      success:   true,
    });
    await alert.save();

    return success(res, 201, "🚨 Emergency alert created and dispatched", alert);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/emergency
// List alerts (doctor: all active/assigned; patient: own history)
// ────────────────────────────────────────────────────────────────
const getAlerts = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;

    const filter = {};
    if (req.user.role === "patient") {
      filter.patient = req.user.id;
    } else if (req.user.role === "doctor") {
      filter.$or = [
        { assignedDoctor: req.user.id },
        { status: "active" }, // doctors can see all active alerts
      ];
    }

    if (req.query.status)   filter.status   = req.query.status;
    if (req.query.severity) filter.severity = req.query.severity;

    const [alerts, total] = await Promise.all([
      EmergencyAlert.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("patient",        "firstName lastName phone emergencyContact")
        .populate("assignedDoctor", "firstName lastName specialty")
        .populate("acknowledgedBy", "firstName lastName"),
      EmergencyAlert.countDocuments(filter),
    ]);

    return success(res, 200, "Emergency alerts retrieved", alerts, paginate(page, limit, total));
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/emergency/:id
// ────────────────────────────────────────────────────────────────
const getAlertById = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id)
      .populate("patient",        "firstName lastName phone emergencyContact bloodGroup allergies")
      .populate("assignedDoctor", "firstName lastName specialty phone")
      .populate("acknowledgedBy", "firstName lastName role");

    if (!alert) return error(res, 404, "Emergency alert not found");

    return success(res, 200, "Alert retrieved", alert);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/emergency/:id/acknowledge
// Doctor acknowledges the alert
// ────────────────────────────────────────────────────────────────
const acknowledgeAlert = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return error(res, 404, "Alert not found");

    if (alert.status !== "active") {
      return error(res, 400, `Alert is already ${alert.status}`);
    }

    alert.status         = "acknowledged";
    alert.acknowledgedAt = new Date();
    alert.acknowledgedBy = req.user.id;
    await alert.save();

    // Notify patient their alert was acknowledged
    notifyUser(String(alert.patient), "emergency-acknowledged", {
      alertId:  alert._id,
      doctorId: req.user.id,
      message:  "A doctor has acknowledged your emergency alert and is responding.",
    });

    return success(res, 200, "Alert acknowledged", alert);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/emergency/:id/resolve
// Doctor resolves / closes the alert
// ────────────────────────────────────────────────────────────────
const resolveAlert = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return error(res, 404, "Alert not found");

    if (alert.status === "resolved") return error(res, 400, "Alert already resolved");

    alert.status          = req.body.falseAlarm ? "false-alarm" : "resolved";
    alert.resolvedAt      = new Date();
    alert.resolutionNotes = req.body.notes || "";
    await alert.save();

    notifyUser(String(alert.patient), "emergency-resolved", {
      alertId: alert._id,
      status:  alert.status,
      notes:   alert.resolutionNotes,
    });

    return success(res, 200, "Alert resolved", alert);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/emergency/history
// Patient's own SOS history
// ────────────────────────────────────────────────────────────────
const getMyHistory = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);

    const [alerts, total] = await Promise.all([
      EmergencyAlert.find({ patient: req.user.id })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("assignedDoctor", "firstName lastName specialty"),
      EmergencyAlert.countDocuments({ patient: req.user.id }),
    ]);

    return success(res, 200, "Emergency history retrieved", alerts, paginate(page, limit, total));
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createAlert, getAlerts, getAlertById,
  acknowledgeAlert, resolveAlert, getMyHistory,
};
