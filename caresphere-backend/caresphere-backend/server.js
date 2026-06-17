// server.js — CareSphere v2 Entry Point
// ─────────────────────────────────────────────────────────────────
require("dotenv").config();

const http    = require("http");
const express = require("express");
const cors    = require("cors");
const helmet  = require("helmet");
const morgan  = require("morgan");
const path    = require("path");
const rateLimit = require("express-rate-limit");

const connectDB        = require("./config/db");
const { initSocket }   = require("./config/socket");
const { notFound, errorHandler } = require("./middleware/errorHandler");

// ── Routes ─────────────────────────────────────────────────────
const authRoutes         = require("./routes/authRoutes");
const vitalsRoutes       = require("./routes/vitalsRoutes");
const ehrRoutes          = require("./routes/ehrRoutes");
const telemedicineRoutes = require("./routes/telemedicineRoutes");
const appointmentRoutes  = require("./routes/appointmentRoutes");
const scribeRoutes       = require("./routes/scribeRoutes");
const emergencyRoutes    = require("./routes/emergencyRoutes");
const dbStatsRoutes      = require("./routes/dbStatsRoutes");

// ── Bootstrap ──────────────────────────────────────────────────
const bootstrap = async () => {
  // 1. Connect to MongoDB
  await connectDB();

  const app    = express();
  const server = http.createServer(app);

  // 2. Init Socket.IO (must be before route handlers that use getIO())
  initSocket(server);

  // ── Security Middleware ──────────────────────────────────────
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }, // allow file serving
    })
  );

  // ── CORS ─────────────────────────────────────────────────────
  const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((o) => o.trim());

  app.use(
    cors({
      origin: (origin, cb) => {
        // Allow non-browser tools (Postman, curl) and whitelisted origins
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        cb(new Error(`CORS blocked: ${origin}`));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  // ── Rate Limiting ────────────────────────────────────────────
  const globalLimiter = rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max:      Number(process.env.RATE_LIMIT_MAX) || 100,
    standardHeaders: true,
    legacyHeaders:   false,
    message: { success: false, message: "Too many requests, please try again later." },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders:   false,
    message: { success: false, message: "Too many login attempts, please try again later." },
  });

  const emergencyLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 5,              // max 5 SOS per minute per IP
    message: { success: false, message: "Too many emergency requests." },
  });

  app.use("/api/", globalLimiter);
  app.use("/api/auth/login",    authLimiter);
  app.use("/api/auth/register", authLimiter);
  app.use("/api/emergency",     emergencyLimiter);

  // ── Body Parsing ─────────────────────────────────────────────
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // ── Request Logging ──────────────────────────────────────────
  if (process.env.NODE_ENV === "development") {
    app.use(morgan("dev"));
  } else {
    app.use(morgan("combined"));
  }

  // ── Static File Serving (uploaded reports/avatars) ───────────
  const uploadsDir = path.join(__dirname, process.env.UPLOAD_DIR || "uploads");
  app.use("/uploads", express.static(uploadsDir));

  // ── Health Check ─────────────────────────────────────────────
  app.get("/api/health", (_req, res) => {
    res.json({
      success:     true,
      message:     "CareSphere API is healthy 🏥",
      version:     "2.0.0",
      environment: process.env.NODE_ENV || "development",
      timestamp:   new Date().toISOString(),
      uptime:      `${Math.floor(process.uptime())}s`,
    });
  });

  // ── API Test ─────────────────────────────────────────────────
  app.get("/api/test", (_req, res) => {
    res.json({ success: true, message: "CareSphere Backend v2 is connected ✅" });
  });

  // ── API Routes ───────────────────────────────────────────────
  app.use("/api/auth",         authRoutes);
  app.use("/api/vitals",       vitalsRoutes);
  app.use("/api/ehr",          ehrRoutes);
  app.use("/api/telemedicine", telemedicineRoutes);
  app.use("/api/appointments", appointmentRoutes);
  app.use("/api/scribe",       scribeRoutes);
  app.use("/api/emergency",    emergencyRoutes);
  app.use("/api/db-stats",     dbStatsRoutes);

  // ── 404 & Error Handling ─────────────────────────────────────
  app.use(notFound);
  app.use(errorHandler);

  // ── Start Server ─────────────────────────────────────────────
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`
  ╔═══════════════════════════════════════════════╗
  ║   🏥  CareSphere API v2.0                     ║
  ╠═══════════════════════════════════════════════╣
  ║  Port        : ${PORT}                            ║
  ║  Mode        : ${(process.env.NODE_ENV || "development").padEnd(28)} ║
  ║  MongoDB     : Connected ✅                    ║
  ║  Socket.IO   : Active  🔌                     ║
  ╠═══════════════════════════════════════════════╣
  ║  Routes:                                      ║
  ║   POST /api/auth/register                     ║
  ║   POST /api/auth/login                        ║
  ║   GET  /api/vitals                            ║
  ║   GET  /api/ehr                               ║
  ║   POST /api/telemedicine/rooms                ║
  ║   GET  /api/appointments                      ║
  ║   POST /api/scribe/:id/lines                  ║
  ║   POST /api/emergency                         ║
  ║   GET  /api/health                            ║
  ╚═══════════════════════════════════════════════╝
    `);
  });

  // ── Graceful Shutdown ────────────────────────────────────────
  const shutdown = (signal) => {
    console.log(`\n⚠️  ${signal} received. Shutting down gracefully...`);
    server.close(() => {
      console.log("✅ HTTP server closed.");
      require("mongoose").connection.close(false, () => {
        console.log("✅ MongoDB connection closed.");
        process.exit(0);
      });
    });
    // Force exit after 10s
    setTimeout(() => process.exit(1), 10_000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT",  () => shutdown("SIGINT"));

  // Unhandled rejections
  process.on("unhandledRejection", (err) => {
    console.error("💀 Unhandled Rejection:", err.message);
    shutdown("unhandledRejection");
  });
};

bootstrap();
