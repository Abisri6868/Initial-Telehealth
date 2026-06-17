// models/Transcript.js — AI Medical Scribe transcripts
const mongoose = require("mongoose");

const transcriptLineSchema = new mongoose.Schema(
  {
    speaker:   { type: String, required: true },   // "Dr. Vance" | "Patient" | "[SYSTEM]"
    role:      { type: String, enum: ["doctor", "patient", "system", "ai"] },
    text:      { type: String, required: true, maxlength: 2000 },
    timestamp: { type: Date, default: Date.now },
    confidence:{ type: Number, min: 0, max: 1 },   // ASR confidence score
  },
  { _id: false }
);

const transcriptSchema = new mongoose.Schema(
  {
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consultation",
      required: true,
      index: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // ── Full transcript ───────────────────────────────────────
    lines: [transcriptLineSchema],

    // ── AI-generated summary ──────────────────────────────────
    summary: {
      chiefComplaint:  { type: String },
      diagnosis:       { type: String },
      treatmentPlan:   { type: String },
      medications:     [{ name: String, dosage: String }],
      followUpPlan:    { type: String },
      generatedAt:     { type: Date },
      generatedBy:     { type: String, default: "CareSphere AI Scribe" },
    },

    // ── Meta ──────────────────────────────────────────────────
    language:       { type: String, default: "en" },
    wordCount:      { type: Number, default: 0 },
    durationSecs:   { type: Number },
    isConfidential: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Auto-calculate word count before save
transcriptSchema.pre("save", function (next) {
  const allText = this.lines.map((l) => l.text).join(" ");
  this.wordCount = allText.split(/\s+/).filter(Boolean).length;
  next();
});

module.exports = mongoose.model("Transcript", transcriptSchema);
