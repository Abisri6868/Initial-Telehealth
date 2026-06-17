// models/Appointment.js — Appointment booking
const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // ── Scheduling ────────────────────────────────────────────
    date: {
      type: Date,
      required: [true, "Appointment date is required"],
    },
    startTime: {
      type: String,  // "HH:MM" 24-hr
      required: [true, "Start time is required"],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"],
    },
    endTime: {
      type: String,
      required: [true, "End time is required"],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"],
    },
    duration: { type: Number, default: 30 }, // minutes

    // ── Details ───────────────────────────────────────────────
    type: {
      type: String,
      enum: ["telemedicine", "in-person", "follow-up", "emergency"],
      default: "telemedicine",
    },
    reason: {
      type: String,
      required: [true, "Reason for appointment is required"],
      maxlength: 500,
    },
    notes: { type: String, maxlength: 1000 },

    // ── Status ────────────────────────────────────────────────
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "completed", "no-show"],
      default: "pending",
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    cancellationReason: { type: String, maxlength: 500 },
    cancelledAt: { type: Date },

    // ── Telemedicine link (if virtual) ────────────────────────
    roomId:   { type: String },
    meetingLink: { type: String },

    // ── Reminders ─────────────────────────────────────────────
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// ── Compound index to prevent duplicate slots per doctor ───────
appointmentSchema.index(
  { doctor: 1, date: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { status: { $nin: ["cancelled"] } } }
);

appointmentSchema.index({ patient: 1, date: -1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
