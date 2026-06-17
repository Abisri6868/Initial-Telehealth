const mongoose = require("mongoose");
const { success, error } = require("../utils/apiResponse");

// Whitelist of valid collection names for security inside the caresphere DB
const ALLOWED_COLLECTIONS = [
  "transcripts",
  "users",
  "appointments",
  "vitals",
  "consultations",
  "emergencyalerts",
  "patients",
  "auditlogs",
  "doctors",
  "medicalrecords",
  "prescriptions"
];

/**
 * Get MongoDB stats, databases, and collections
 */
const getDbStats = async (req, res, next) => {
  try {
    const admin = mongoose.connection.db.admin();

    // 1. Fetch Build Info
    const buildInfo = await admin.buildInfo().catch(() => ({ version: "Unknown", modules: [] }));
    const version = buildInfo.version || "Unknown";
    const modules = buildInfo.modules || [];
    const edition = modules.includes("enterprise") ? `MongoDB ${version} Enterprise` : `MongoDB ${version} Community`;

    // 2. Fetch Server Status
    const serverStatus = await admin.serverStatus().catch(() => ({ uptime: 0, repl: null }));
    const uptime = serverStatus.uptime || 0;
    const host = serverStatus.host || process.env.MONGO_URI.split("@").pop().split("/")[0] || "localhost:27017";
    const clusterType = serverStatus.repl ? "Replica Set" : "Standalone";

    // 3. List Databases and collections
    const dbList = await admin.listDatabases().catch(() => ({ databases: [] }));
    const dbs = [];
    let totalCollections = 0;

    for (const dbInfo of dbList.databases) {
      const db = mongoose.connection.client.db(dbInfo.name);
      const collections = await db.listCollections().toArray().catch(() => []);
      totalCollections += collections.length;

      dbs.push({
        name: dbInfo.name,
        sizeOnDisk: dbInfo.sizeOnDisk,
        empty: dbInfo.empty,
        collectionsCount: collections.length,
        collections: collections.map((c) => c.name),
      });
    }

    // 4. Detailed Collection Counts inside 'caresphere' DB
    const caresphereCollections = [];
    const currentDb = mongoose.connection.db;
    
    // Find all collections inside current caresphere database
    const rawCollections = await currentDb.listCollections().toArray().catch(() => []);
    
    for (const col of rawCollections) {
      const colName = col.name;
      const count = await currentDb.collection(colName).estimatedDocumentCount().catch(() => 0);
      
      caresphereCollections.push({
        name: colName,
        documentCount: count,
      });
    }

    const payload = {
      host,
      clusterType,
      version,
      edition,
      uptime,
      totalDbs: dbList.databases.length,
      totalCollections,
      dbs,
      caresphereCollections
    };

    return success(res, 200, "Database stats retrieved successfully", payload);
  } catch (err) {
    next(err);
  }
};

/**
 * Get sample documents from a specific collection (Document Inspector)
 */
const getCollectionSampleDocs = async (req, res, next) => {
  try {
    const { collectionName } = req.params;

    if (!ALLOWED_COLLECTIONS.includes(collectionName.toLowerCase())) {
      return error(res, 403, `Access denied: Inspection is not allowed on collection '${collectionName}'`);
    }

    const currentDb = mongoose.connection.db;
    const sampleDocs = await currentDb
      .collection(collectionName)
      .find({})
      .sort({ _id: -1 }) // Show newest documents first
      .limit(10)
      .toArray();

    return success(res, 200, `Sample documents from collection ${collectionName} retrieved`, sampleDocs);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDbStats,
  getCollectionSampleDocs
};
