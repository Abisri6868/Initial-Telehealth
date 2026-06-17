// models/Consultation.js — Telemedicine room and consultation log
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const consultationSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      default: () => `CS-ROOM-${uuidv4().split("-")[0].toUpperCase()}`,
      unique: true,
      index: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // ── Timing ────────────────────────────────────────────────
    startedAt:  { type: Date },
    endedAt:    { type: Date },
    duration:   { type: Number }, // seconds

    // ── Status ────────────────────────────────────────────────
    status: {
      type: String,
      enum: ["waiting", "active", "completed", "cancelled"],
      default: "waiting",
    },

    // ── Communication log ─────────────────────────────────────
    chatLog: [
      {
        sender:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        senderRole:{ type: String, enum: ["patient", "doctor", "system"] },
        message:   { type: String, maxlength: 2000 },
        timestamp: { type: Date, default: Date.now },
      },
    ],

    // ── Clinical summary ──────────────────────────────────────
    summary: { type: String, maxlength: 5000 },
    prescriptions: [
      {
        name:      String,
        dosage:    String,
        frequency: String,
        duration:  String,
      },
    ],
    followUpRequired: { type: Boolean, default: false },
    followUpDate:     { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Consultation", consultationSchema);
