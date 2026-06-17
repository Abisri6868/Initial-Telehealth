// models/Vitals.js — Patient vital signs
const mongoose = require("mongoose");
const { calculateHealthStatus } = require("../utils/healthCalculator");

const vitalsSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User", // patient self or doctor
    },

    // ── Measurements ─────────────────────────────────────────
    heartRate: {
      type: Number,
      min: [20, "Heart rate too low"],
      max: [300, "Heart rate too high"],
    },
    bloodPressure: {
      systolic: { type: Number, min: 50, max: 300 },
      diastolic: { type: Number, min: 30, max: 200 },
    },
    spo2: {
      type: Number,
      min: [0, "SpO2 cannot be negative"],
      max: [100, "SpO2 cannot exceed 100"],
    },
    temperature: {
      type: Number, // Fahrenheit
      min: 85,
      max: 115,
    },
    respiratoryRate: { type: Number, min: 5, max: 60 }, // breaths/min
    weight: { type: Number, min: 1 },   // kg
    height: { type: Number, min: 30 },  // cm
    bmi: { type: Number },

    // ── Auto-calculated ───────────────────────────────────────
    healthStatus: {
      type: String,
      enum: ["normal", "warning", "critical"],
      default: "normal",
    },
    notes: { type: String, maxlength: 500 },
    source: {
      type: String,
      enum: ["manual", "device", "wearable"],
      default: "manual",
    },
  },
  { timestamps: true }
);

// ── Pre-save: auto-calculate healthStatus and BMI ─────────────
vitalsSchema.pre("save", function (next) {
  // BMI
  if (this.weight && this.height) {
    const heightM = this.height / 100;
    this.bmi = parseFloat((this.weight / (heightM * heightM)).toFixed(1));
  }

  // Health status
  this.healthStatus = calculateHealthStatus({
    heartRate: this.heartRate,
    systolic: this.bloodPressure?.systolic,
    diastolic: this.bloodPressure?.diastolic,
    spo2: this.spo2,
    temperatureF: this.temperature,
  });

  next();
});

// ── Indexes ────────────────────────────────────────────────────
vitalsSchema.index({ patient: 1, createdAt: -1 });

module.exports = mongoose.model("Vitals", vitalsSchema);
