// controllers/ehrController.js — Electronic Health Records
const path = require("path");
const MedicalRecord = require("../models/MedicalRecord");
const { success, error, paginate } = require("../utils/apiResponse");

// ────────────────────────────────────────────────────────────────
// POST /api/ehr
// Create a new medical record (doctor only)
// ────────────────────────────────────────────────────────────────
const createRecord = async (req, res, next) => {
  try {
    const {
      patientId, visitDate, visitType, chiefComplaint,
      diagnosis, icdCode, treatment, medications,
      labResults, followUpDate, followUpNotes, tags, isConfidential,
    } = req.body;

    const record = await MedicalRecord.create({
      patient: patientId,
      doctor:  req.user.id,
      visitDate, visitType, chiefComplaint,
      diagnosis, icdCode, treatment, medications,
      labResults, followUpDate, followUpNotes, tags,
      isConfidential: isConfidential || false,
    });

    await record.populate([
      { path: "patient", select: "firstName lastName dateOfBirth bloodGroup" },
      { path: "doctor",  select: "firstName lastName specialty" },
    ]);

    return success(res, 201, "Medical record created", record);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/ehr
// Patient: own records. Doctor: their patients' records.
// ────────────────────────────────────────────────────────────────
const getRecords = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;

    const filter = {};
    if (req.user.role === "patient") {
      filter.patient = req.user.id;
    } else if (req.user.role === "doctor") {
      filter.doctor = req.user.id;
      if (req.query.patientId) filter.patient = req.query.patientId;
    }

    // Optional filters
    if (req.query.visitType) filter.visitType = req.query.visitType;
    if (req.query.from) filter.visitDate = { $gte: new Date(req.query.from) };
    if (req.query.to)   filter.visitDate = { ...filter.visitDate, $lte: new Date(req.query.to) };
    if (req.query.tag)  filter.tags = req.query.tag;

    const [records, total] = await Promise.all([
      MedicalRecord.find(filter)
        .sort({ visitDate: -1 })
        .skip(skip)
        .limit(limit)
        .populate("patient", "firstName lastName dateOfBirth")
        .populate("doctor",  "firstName lastName specialty"),
      MedicalRecord.countDocuments(filter),
    ]);

    return success(res, 200, "Medical records retrieved", records, paginate(page, limit, total));
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// GET /api/ehr/:id
// ────────────────────────────────────────────────────────────────
const getRecordById = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id)
      .populate("patient", "firstName lastName dateOfBirth gender bloodGroup allergies")
      .populate("doctor",  "firstName lastName specialty licenseNumber");

    if (!record) return error(res, 404, "Medical record not found");

    // Access control
    const isOwner  = String(record.patient._id) === req.user.id;
    const isDoctor = String(record.doctor?._id)  === req.user.id;
    if (!isOwner && !isDoctor && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    return success(res, 200, "Medical record retrieved", record);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// PUT /api/ehr/:id
// Update diagnosis / treatment (doctor only)
// ────────────────────────────────────────────────────────────────
const updateRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return error(res, 404, "Medical record not found");

    if (String(record.doctor) !== req.user.id && req.user.role !== "admin") {
      return error(res, 403, "Only the attending doctor can edit this record");
    }

    const EDITABLE = [
      "diagnosis", "icdCode", "treatment", "medications",
      "labResults", "followUpDate", "followUpNotes",
      "chiefComplaint", "visitType", "tags", "isConfidential",
    ];
    EDITABLE.forEach((f) => { if (req.body[f] !== undefined) record[f] = req.body[f]; });

    await record.save();
    return success(res, 200, "Medical record updated", record);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// POST /api/ehr/:id/attachments
// Upload a report / document to a record
// ────────────────────────────────────────────────────────────────
const uploadAttachment = async (req, res, next) => {
  try {
    if (!req.file) return error(res, 400, "No file uploaded");

    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return error(res, 404, "Medical record not found");

    const isOwner  = String(record.patient) === req.user.id;
    const isDoctor = String(record.doctor)   === req.user.id;
    if (!isOwner && !isDoctor && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    const attachment = {
      fileName:    req.file.originalname,
      filePath:    req.file.path.replace(/\\/g, "/"),
      fileType:    req.file.mimetype,
      fileSize:    req.file.size,
      description: req.body.description || "",
    };

    record.attachments.push(attachment);
    await record.save();

    return success(res, 200, "File uploaded and attached to record", attachment);
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// DELETE /api/ehr/:id/attachments/:attachmentId
// ────────────────────────────────────────────────────────────────
const deleteAttachment = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return error(res, 404, "Medical record not found");

    const attachIdx = record.attachments.findIndex(
      (a) => String(a._id) === req.params.attachmentId
    );
    if (attachIdx === -1) return error(res, 404, "Attachment not found");

    record.attachments.splice(attachIdx, 1);
    await record.save();

    return success(res, 200, "Attachment removed");
  } catch (err) {
    next(err);
  }
};

// ────────────────────────────────────────────────────────────────
// DELETE /api/ehr/:id
// ────────────────────────────────────────────────────────────────
const deleteRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return error(res, 404, "Medical record not found");

    if (String(record.doctor) !== req.user.id && req.user.role !== "admin") {
      return error(res, 403, "Access denied");
    }

    await record.deleteOne();
    return success(res, 200, "Medical record deleted");
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createRecord, getRecords, getRecordById,
  updateRecord, uploadAttachment, deleteAttachment, deleteRecord,
};
