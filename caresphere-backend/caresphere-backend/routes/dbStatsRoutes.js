const router = require("express").Router();
const { getDbStats, getCollectionSampleDocs } = require("../controllers/dbStatsController");

/**
 * @route  GET /api/db-stats
 * @access Public (or protected if needed, public for direct front-end integration)
 */
router.get("/", getDbStats);

/**
 * @route  GET /api/db-stats/collection/:collectionName
 * @access Public
 */
router.get("/collection/:collectionName", getCollectionSampleDocs);

module.exports = router;
