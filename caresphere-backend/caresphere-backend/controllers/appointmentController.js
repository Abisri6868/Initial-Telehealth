// controllers/appointmentController.js — Appointment booking & management
const Appointment = require("../models/Appointment");
const User        = require("../models/User");
const { success, error, paginate } = require("../utils/apiResponse");
const { notifyUser } = require("../services/notificationService");
const { v4: uuidv4 } = require("uuid");

// ────────────────────────────────────────────────────────────────
// POST /api/appointments
// Book an appointment (patient books for themselves)
// ────────────────────────────────────────────────────────────────
const bookAppointment = async (req, res, next) => {
  try {
    const {
      doctorId, date, startTime, endTime,
      duration, type, reason, notes,
    } = req.body;

    // Verify doctor exists
    const doctor = await User.findOne({ _id: doctorId, role: "doctor" });
    if (!doctor) return error(res, 404, "Doctor not found");

    // Check slot availability — the unique index handles the DB constraint,
    // but we give a friendly error here.
    const clash = await Appointment.findOne({
      doctor:    doctorId,
      date:      new Date(date),
      startTime,
      status:    { $nin: ["cancelled"] },
    });
    if (clash) {
      return error(res, 409, `This time slot (${startTime}) is already booked. Please choose another.`);
    }

    const appointment = await Appointment.create({
      patient:   req.user.id,
      doctor:    doctorId,
      date:      new Date(date),
      startTime,
      endTime:   endTime || startTime,
      duration:  duration || 30,
      type:      type || "telemedicine",
      reason,
      notes,
      roomId: type === "telemedicine" ? `CS-APT-${uuidv4().split("-")[0].toUpperCase()}` : undefined,
    });

    await appointment.populate([
      { path: "patient", select: "firstName lastName email phone" },
      { path: "doctor",  select: "firstName lastName specialty" },
    ]);

    // Notify doctor
    notifyUser(String(doctorId), "new-appointment", {
      appointmentId: appointment._id,
      patient: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
      date,
      startTime,
      reason,
    });

    return success(res, 201, "Appointment booked successfully", appointment);
  } catch (err) {
    // Mongo unique index violation
    if (err.code === 11000) {
      return error(res, 409, "This time slot is already booked. Please choose another.");
    }
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/appointments
// List appointments for the current user (patient or doctor)
// ────────────────────────────────────────────────────────────────
const getAppointments = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;

    const filter =
      req.user.role === "doctor"
        ? { doctor: req.user.id }
        : { patient: req.user.id };

    if (req.query.status) filter.status = req.query.status;
    if (req.query.type)   filter.type   = req.query.type;
    if (req.query.from)   filter.date   = { $gte: new Date(req.query.from) };
    if (req.query.to)     filter.date   = { ...filter.date, $lte: new Date(req.query.to) };

    const sort = req.query.upcoming === "true"
      ? { date: 1, startTime: 1 }
      : { date: -1, startTime: -1 };

    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate("patient", "firstName lastName phone")
        .populate("doctor",  "firstName lastName specialty"),
      Appointment.countDocuments(filter),
    ]);

    return success(res, 200, "Appointments retrieved", appointments, paginate(page, limit, total));
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/appointments/:id
// ────────────────────────────────────────────────────────────────
const getAppointmentById = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate("patient", "firstName lastName email phone dateOfBirth bloodGroup")
      .populate("doctor",  "firstName lastName specialty licenseNumber");

    if (!appointment) return error(res, 404, "Appointment not found");

    const isParticipant =
      String(appointment.patient._id) === req.user.id ||
      String(appointment.doctor._id)  === req.user.id ||
      req.user.role === "admin";

    if (!isParticipant) return error(res, 403, "Access denied");

    return success(res, 200, "Appointment retrieved", appointment);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/appointments/:id/confirm
// Doctor confirms an appointment
// ────────────────────────────────────────────────────────────────
const confirmAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return error(res, 404, "Appointment not found");

    if (String(appointment.doctor) !== req.user.id) {
      return error(res, 403, "Only the assigned doctor can confirm this appointment");
    }
    if (appointment.status !== "pending") {
      return error(res, 400, `Appointment is already ${appointment.status}`);
    }

    appointment.status = "confirmed";
    await appointment.save();

    notifyUser(String(appointment.patient), "appointment-confirmed", {
      appointmentId: appointment._id,
      date:      appointment.date,
      startTime: appointment.startTime,
    });

    return success(res, 200, "Appointment confirmed", appointment);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/appointments/:id/cancel
// Patient or doctor cancels
// ────────────────────────────────────────────────────────────────
const cancelAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return error(res, 404, "Appointment not found");

    const isParticipant =
      String(appointment.patient) === req.user.id ||
      String(appointment.doctor)  === req.user.id;

    if (!isParticipant && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    if (["cancelled", "completed"].includes(appointment.status)) {
      return error(res, 400, `Cannot cancel an appointment that is already ${appointment.status}`);
    }

    appointment.status             = "cancelled";
    appointment.cancelledBy        = req.user.id;
    appointment.cancellationReason = req.body.reason || "No reason provided";
    appointment.cancelledAt        = new Date();
    await appointment.save();

    // Notify the other party
    const notifyId =
      req.user.id === String(appointment.patient)
        ? appointment.doctor
        : appointment.patient;

    notifyUser(String(notifyId), "appointment-cancelled", {
      appointmentId: appointment._id,
      reason: appointment.cancellationReason,
      cancelledBy: req.user.role,
    });

    return success(res, 200, "Appointment cancelled", appointment);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/appointments/:id/complete
// Mark appointment as completed (doctor)
// ────────────────────────────────────────────────────────────────
const completeAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return error(res, 404, "Appointment not found");

    if (String(appointment.doctor) !== req.user.id && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    appointment.status = "completed";
    if (req.body.notes) appointment.notes = req.body.notes;
    await appointment.save();

    return success(res, 200, "Appointment marked as completed", appointment);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/appointments/doctors/:doctorId/slots
// Check available slots for a doctor on a given date
// ────────────────────────────────────────────────────────────────
const getAvailableSlots = async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;

    if (!date) return error(res, 400, "date query parameter is required (YYYY-MM-DD)");

    const booked = await Appointment.find({
      doctor: doctorId,
      date:   new Date(date),
      status: { $nin: ["cancelled"] },
    }).select("startTime endTime");

    const bookedSlots = booked.map((a) => a.startTime);

    // Generate 30-min slots 08:00 – 18:00
    const ALL_SLOTS = [];
    for (let h = 8; h < 18; h++) {
      ALL_SLOTS.push(`${String(h).padStart(2, "0")}:00`);
      ALL_SLOTS.push(`${String(h).padStart(2, "0")}:30`);
    }

    const available = ALL_SLOTS.map((slot) => ({
      time:      slot,
      available: !bookedSlots.includes(slot),
    }));

    return success(res, 200, `Slots for ${date}`, available);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookAppointment, getAppointments, getAppointmentById,
  confirmAppointment, cancelAppointment, completeAppointment, getAvailableSlots,
};
