// controllers/scribeController.js — AI Medical Scribe
const Transcript  = require("../models/Transcript");
const Consultation = require("../models/Consultation");
const { appendTranscriptLine, finaliseTranscript } = require("../services/scribeService");
const { notifyRoom } = require("../services/notificationService");
const { success, error, paginate } = require("../utils/apiResponse");

// ────────────────────────────────────────────────────────────────
// POST /api/scribe/:consultationId/lines
// Stream a transcript line (real-time during call)
// ────────────────────────────────────────────────────────────────
const addLine = async (req, res, next) => {
  try {
    const { consultationId } = req.params;
    const { speaker, text, role, confidence } = req.body;

    if (!text || !speaker) {
      return error(res, 400, "speaker and text are required");
    }

    const consultation = await Consultation.findById(consultationId);
    if (!consultation) return error(res, 404, "Consultation not found");

    // Only participants can add lines
    const isParticipant =
      String(consultation.patient) === req.user.id ||
      String(consultation.doctor)  === req.user.id;
    if (!isParticipant && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    const line = {
      speaker,
      text,
      role:       role || req.user.role,
      confidence: confidence || null,
      timestamp:  new Date(),
    };

    const transcript = await appendTranscriptLine(
      consultationId,
      consultation.patient,
      consultation.doctor,
      line
    );

    // Broadcast to room so both participants see the live transcript
    notifyRoom(consultation.roomId, "scribe-line", line);

    return success(res, 201, "Transcript line saved", line);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/scribe/:consultationId/bulk
// Save multiple lines at once (end-of-session upload)
// ────────────────────────────────────────────────────────────────
const addBulkLines = async (req, res, next) => {
  try {
    const { consultationId } = req.params;
    const { lines } = req.body;

    if (!Array.isArray(lines) || lines.length === 0) {
      return error(res, 400, "lines must be a non-empty array");
    }

    const consultation = await Consultation.findById(consultationId);
    if (!consultation) return error(res, 404, "Consultation not found");

    let transcript = await Transcript.findOne({ consultation: consultationId });

    if (!transcript) {
      transcript = await Transcript.create({
        consultation: consultationId,
        patient: consultation.patient,
        doctor:  consultation.doctor,
        lines:   [],
      });
    }

    transcript.lines.push(...lines.map((l) => ({ ...l, timestamp: l.timestamp || new Date() })));
    await transcript.save();

    return success(res, 200, `${lines.length} lines saved`, { wordCount: transcript.wordCount });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/scribe/:consultationId
// Retrieve full transcript
// ────────────────────────────────────────────────────────────────
const getTranscript = async (req, res, next) => {
  try {
    const transcript = await Transcript.findOne({
      consultation: req.params.consultationId,
    })
      .populate("patient", "firstName lastName")
      .populate("doctor",  "firstName lastName specialty");

    if (!transcript) return error(res, 404, "Transcript not found");

    const isParticipant =
      String(transcript.patient._id) === req.user.id ||
      String(transcript.doctor?._id) === req.user.id ||
      req.user.role === "admin";

    if (!isParticipant) return error(res, 403, "Access denied");

    return success(res, 200, "Transcript retrieved", transcript);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/scribe/:consultationId/summarise
// Generate AI summary from transcript
// ────────────────────────────────────────────────────────────────
const generateSummary = async (req, res, next) => {
  try {
    const transcript = await finaliseTranscript(req.params.consultationId);
    return success(res, 200, "Consultation summary generated", transcript.summary);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/scribe/:consultationId/summary
// Manually update/override the AI summary
// ────────────────────────────────────────────────────────────────
const updateSummary = async (req, res, next) => {
  try {
    const transcript = await Transcript.findOne({
      consultation: req.params.consultationId,
    });
    if (!transcript) return error(res, 404, "Transcript not found");

    // Only doctor can override
    if (String(transcript.doctor) !== req.user.id && req.user.role !== "admin") {
      return error(res, 403, "Only the attending doctor can edit the summary");
    }

    const FIELDS = ["chiefComplaint", "diagnosis", "treatmentPlan", "medications", "followUpPlan"];
    FIELDS.forEach((f) => {
      if (req.body[f] !== undefined) transcript.summary[f] = req.body[f];
    });
    transcript.summary.generatedAt = new Date();

    await transcript.save();
    return success(res, 200, "Summary updated", transcript.summary);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/scribe/history
// All transcripts for current user (paginated)
// ────────────────────────────────────────────────────────────────
const getTranscriptHistory = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;

    const filter =
      req.user.role === "doctor"
        ? { doctor: req.user.id }
        : { patient: req.user.id };

    const [transcripts, total] = await Promise.all([
      Transcript.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("patient", "firstName lastName")
        .populate("doctor",  "firstName lastName specialty")
        .select("-lines"), // omit lines for list view
      Transcript.countDocuments(filter),
    ]);

    return success(res, 200, "Transcript history retrieved", transcripts, paginate(page, limit, total));
  } catch (err) {
    next(err);
  }
};

module.exports = {
  addLine, addBulkLines, getTranscript,
  generateSummary, updateSummary, getTranscriptHistory,
};
