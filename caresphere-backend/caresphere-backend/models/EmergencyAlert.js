// models/EmergencyAlert.js — Emergency SOS alerts
const mongoose = require("mongoose");

const emergencyAlertSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignedDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // ── Alert details ─────────────────────────────────────────
    type: {
      type: String,
      enum: ["cardiac", "respiratory", "fall", "stroke", "other"],
      default: "other",
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "high",
    },
    message: {
      type: String,
      required: [true, "Emergency message is required"],
      maxlength: 1000,
    },

    // ── Location ──────────────────────────────────────────────
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0],
      },
      address: { type: String },
    },

    // ── Vitals at time of alert ───────────────────────────────
    vitalsAtAlert: {
      heartRate:  Number,
      systolic:   Number,
      diastolic:  Number,
      spo2:       Number,
      temperature:Number,
    },

    // ── Status lifecycle ──────────────────────────────────────
    status: {
      type: String,
      enum: ["active", "acknowledged", "resolved", "false-alarm"],
      default: "active",
    },
    acknowledgedAt: { type: Date },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    resolvedAt:     { type: Date },
    resolutionNotes:{ type: String, maxlength: 1000 },

    // ── Notifications sent ────────────────────────────────────
    notificationsSent: [
      {
        channel:   { type: String, enum: ["socket", "email", "sms"] },
        sentAt:    { type: Date },
        recipient: String,
        success:   Boolean,
      },
    ],
  },
  { timestamps: true }
);

// Geo index for location-based queries
emergencyAlertSchema.index({ location: "2dsphere" });
emergencyAlertSchema.index({ patient: 1, createdAt: -1 });
emergencyAlertSchema.index({ status: 1 });

module.exports = mongoose.model("EmergencyAlert", emergencyAlertSchema);
