// controllers/vitalsController.js — Patient Dashboard vitals CRUD
const Vitals = require("../models/Vitals");
const { success, error, paginate } = require("../utils/apiResponse");
const { interpretVitals } = require("../utils/healthCalculator");
const { pushVitalsUpdate } = require("../services/notificationService");

// ────────────────────────────────────────────────────────────────
// POST /api/vitals
// Add a new vitals reading (patient or doctor)
// ────────────────────────────────────────────────────────────────
const addVitals = async (req, res, next) => {
  try {
    const {
      heartRate, bloodPressure, spo2, temperature,
      respiratoryRate, weight, height, notes, source,
    } = req.body;

    // Doctors can record for any patient; patients record for themselves
    const patientId =
      req.user.role === "doctor"
        ? req.body.patientId || req.user.id
        : req.user.id;

    const vitals = await Vitals.create({
      patient: patientId,
      recordedBy: req.user.id,
      heartRate,
      bloodPressure,
      spo2,
      temperature,
      respiratoryRate,
      weight,
      height,
      notes,
      source,
    });

    // Push real-time update to patient's dashboard
    pushVitalsUpdate(patientId, vitals.toObject());

    const { status, message } = interpretVitals(vitals);

    return success(res, 201, "Vitals recorded successfully", {
      vitals,
      healthInterpretation: { status, message },
    });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/vitals
// Get paginated vitals history for logged-in patient
// ────────────────────────────────────────────────────────────────
const getVitals = async (req, res, next) => {
  try {
    const patientId =
      req.user.role === "doctor"
        ? req.query.patientId || req.user.id
        : req.user.id;

    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip  = (page - 1) * limit;

    const filter = { patient: patientId };
    if (req.query.from) filter.createdAt = { $gte: new Date(req.query.from) };
    if (req.query.to)   filter.createdAt = { ...filter.createdAt, $lte: new Date(req.query.to) };

    const [vitalsList, total] = await Promise.all([
      Vitals.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("recordedBy", "firstName lastName role"),
      Vitals.countDocuments(filter),
    ]);

    return success(
      res, 200, "Vitals history retrieved",
      vitalsList,
      paginate(page, limit, total)
    );
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/vitals/latest
// Latest reading for quick dashboard display
// ────────────────────────────────────────────────────────────────
const getLatestVitals = async (req, res, next) => {
  try {
    const patientId =
      req.user.role === "doctor"
        ? req.query.patientId || req.user.id
        : req.user.id;

    const vitals = await Vitals.findOne({ patient: patientId })
      .sort({ createdAt: -1 })
      .populate("recordedBy", "firstName lastName");

    if (!vitals) return error(res, 404, "No vitals records found");

    const interpretation = interpretVitals(vitals);
    return success(res, 200, "Latest vitals retrieved", { vitals, interpretation });
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/vitals/:id
// Update a vitals reading (only the recorder can edit, within 24h)
// ────────────────────────────────────────────────────────────────
const updateVitals = async (req, res, next) => {
  try {
    const vitals = await Vitals.findById(req.params.id);
    if (!vitals) return error(res, 404, "Vitals record not found");

    // Ownership check
    if (String(vitals.recordedBy) !== req.user.id && req.user.role !== "admin") {
      return error(res, 403, "You can only edit your own vitals records");
    }

    // 24-hour edit window
    const hoursElapsed = (Date.now() - vitals.createdAt) / 3_600_000;
    if (hoursElapsed > 24 && req.user.role !== "admin") {
      return error(res, 403, "Vitals can only be edited within 24 hours of recording");
    }

    const ALLOWED = ["heartRate", "bloodPressure", "spo2", "temperature",
                     "respiratoryRate", "weight", "height", "notes"];
    ALLOWED.forEach((field) => {
      if (req.body[field] !== undefined) vitals[field] = req.body[field];
    });

    await vitals.save(); // triggers pre-save health recalc

    return success(res, 200, "Vitals updated", vitals);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// DELETE /api/vitals/:id
// ────────────────────────────────────────────────────────────────
const deleteVitals = async (req, res, next) => {
  try {
    const vitals = await Vitals.findById(req.params.id);
    if (!vitals) return error(res, 404, "Vitals record not found");

    if (String(vitals.patient) !== req.user.id && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    await vitals.deleteOne();
    return success(res, 200, "Vitals record deleted");
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/vitals/summary
// Aggregated stats (min/max/avg) for charting
// ────────────────────────────────────────────────────────────────
const getVitalsSummary = async (req, res, next) => {
  try {
    const patientId =
      req.user.role === "doctor"
        ? req.query.patientId || req.user.id
        : req.user.id;

    const days  = parseInt(req.query.days) || 7;
    const since = new Date(Date.now() - days * 24 * 3_600_000);

    const [stats] = await Vitals.aggregate([
      { $match: { patient: require("mongoose").Types.ObjectId.createFromHexString(patientId), createdAt: { $gte: since } } },
      {
        $group: {
          _id: null,
          avgHeartRate:  { $avg: "$heartRate" },
          minHeartRate:  { $min: "$heartRate" },
          maxHeartRate:  { $max: "$heartRate" },
          avgSpo2:       { $avg: "$spo2" },
          avgSystolic:   { $avg: "$bloodPressure.systolic" },
          avgDiastolic:  { $avg: "$bloodPressure.diastolic" },
          avgTemp:       { $avg: "$temperature" },
          totalReadings: { $sum: 1 },
          criticalCount: { $sum: { $cond: [{ $eq: ["$healthStatus", "critical"] }, 1, 0] } },
          warningCount:  { $sum: { $cond: [{ $eq: ["$healthStatus", "warning"]  }, 1, 0] } },
        },
      },
    ]);

    return success(res, 200, `Vitals summary (last ${days} days)`, stats || {});
  } catch (err) {
    next(err);
  }
};

module.exports = {
  addVitals, getVitals, getLatestVitals, updateVitals, deleteVitals, getVitalsSummary,
};
