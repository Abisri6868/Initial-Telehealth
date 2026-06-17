// models/MedicalRecord.js — Electronic Health Record
const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema({
  fileName:    { type: String, required: true },
  filePath:    { type: String, required: true },
  fileType:    { type: String },           // MIME type
  fileSize:    { type: Number },           // bytes
  uploadedAt:  { type: Date, default: Date.now },
  description: { type: String, maxlength: 200 },
});

const medicalRecordSchema = new mongoose.Schema(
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
    },

    // ── Clinical data ─────────────────────────────────────────
    visitDate:    { type: Date, default: Date.now },
    visitType: {
      type: String,
      enum: ["in-person", "telemedicine", "follow-up", "emergency"],
      default: "in-person",
    },
    chiefComplaint: {
      type: String,
      required: [true, "Chief complaint is required"],
      maxlength: 500,
    },
    diagnosis: { type: String, maxlength: 2000 },
    icdCode:   { type: String },  // ICD-10 code
    treatment: { type: String, maxlength: 2000 },
    medications: [
      {
        name:       { type: String },
        dosage:     { type: String },
        frequency:  { type: String },
        duration:   { type: String },
        prescribed: { type: Boolean, default: true },
      },
    ],
    labResults: { type: String, maxlength: 2000 },
    followUpDate:  { type: Date },
    followUpNotes: { type: String, maxlength: 1000 },

    // ── Documents ─────────────────────────────────────────────
    attachments: [attachmentSchema],

    // ── Meta ──────────────────────────────────────────────────
    isConfidential: { type: Boolean, default: false },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

// ── Indexes ────────────────────────────────────────────────────
medicalRecordSchema.index({ patient: 1, visitDate: -1 });
medicalRecordSchema.index({ doctor: 1 });

module.exports = mongoose.model("MedicalRecord", medicalRecordSchema);
