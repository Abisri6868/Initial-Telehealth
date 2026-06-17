// services/scribeService.js — AI Medical Scribe processing logic
const Transcript = require("../models/Transcript");

/**
 * Append a new line to an existing transcript document.
 * Creates the transcript if it doesn't exist yet.
 */
const appendTranscriptLine = async (consultationId, patientId, doctorId, line) => {
  const transcript = await Transcript.findOneAndUpdate(
    { consultation: consultationId },
    {
      $setOnInsert: { patient: patientId, doctor: doctorId },
      $push: { lines: line },
    },
    { upsert: true, new: true }
  );
  return transcript;
};

/**
 * Generate a structured summary from the transcript lines.
 * In production this would call an LLM API (OpenAI, Gemini, etc.)
 * For now we build a best-effort rule-based summary.
 */
const generateSummary = (lines) => {
  const docLines   = lines.filter((l) => l.role === "doctor").map((l) => l.text);
  const patLines   = lines.filter((l) => l.role === "patient").map((l) => l.text);

  // Naive keyword extraction
  const findMatch = (arr, keywords) =>
    arr.find((t) => keywords.some((k) => t.toLowerCase().includes(k))) || "";

  const chiefComplaint = findMatch(patLines, ["pain", "hurt", "feeling", "symptom", "problem"]);
  const diagnosis      = findMatch(docLines, ["diagnos", "condition", "found", "result"]);
  const treatmentPlan  = findMatch(docLines, ["prescrib", "treatment", "recommend", "medication"]);
  const followUpPlan   = findMatch(docLines, ["follow", "next", "schedule", "appointment"]);

  return {
    chiefComplaint:  chiefComplaint || "Not specified",
    diagnosis:       diagnosis      || "Pending review",
    treatmentPlan:   treatmentPlan  || "Pending review",
    medications:     [],
    followUpPlan:    followUpPlan   || "To be scheduled",
    generatedAt:     new Date(),
    generatedBy:     "CareSphere AI Scribe v2",
  };
};

/**
 * Finalise and save AI summary to a transcript.
 */
const finaliseTranscript = async (consultationId) => {
  const transcript = await Transcript.findOne({ consultation: consultationId });
  if (!transcript) throw new Error("Transcript not found");

  const summary = generateSummary(transcript.lines);
  transcript.summary = summary;
  await transcript.save();
  return transcript;
};

module.exports = { appendTranscriptLine, generateSummary, finaliseTranscript };
