// config/socket.js — Socket.IO initialisation & room management
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

let io;

const activeRooms = new Map(); // roomId -> Set of socketIds
const userSocketMap = new Map(); // userId -> socketId

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: (process.env.CORS_ORIGINS || "http://localhost:3000")
        .split(",")
        .map((o) => o.trim()),
      credentials: true,
    },
    pingTimeout: Number(process.env.SOCKET_PING_TIMEOUT) || 60000,
    pingInterval: Number(process.env.SOCKET_PING_INTERVAL) || 25000,
  });

  // ── Auth middleware ───────────────────────────────────────
  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.split(" ")[1];

      if (!token) return next(new Error("No token provided"));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  // ── Connection handler ────────────────────────────────────
  io.on("connection", (socket) => {
    const userId = socket.user?.id;
    console.log(`🔌 Socket connected: ${socket.id} (user: ${userId})`);

    if (userId) userSocketMap.set(userId, socket.id);

    // ── Telemedicine Room Events ──────────────────────────
    socket.on("join-room", ({ roomId }) => {
      socket.join(roomId);
      if (!activeRooms.has(roomId)) activeRooms.set(roomId, new Set());
      activeRooms.get(roomId).add(socket.id);

      socket.to(roomId).emit("peer-joined", {
        socketId: socket.id,
        userId,
        timestamp: new Date().toISOString(),
      });

      console.log(`📋 ${userId} joined room ${roomId}`);
    });

    socket.on("leave-room", ({ roomId }) => {
      socket.leave(roomId);
      activeRooms.get(roomId)?.delete(socket.id);

      socket.to(roomId).emit("peer-left", {
        socketId: socket.id,
        userId,
        timestamp: new Date().toISOString(),
      });
    });

    // ── WebRTC Signalling ─────────────────────────────────
    socket.on("signal", ({ roomId, signal }) => {
      socket.to(roomId).emit("signal", { signal, from: socket.id, userId });
    });

    // ── Chat inside telemedicine room ─────────────────────
    socket.on("chat-message", ({ roomId, message }) => {
      const payload = {
        from: userId,
        message,
        timestamp: new Date().toISOString(),
      };
      io.to(roomId).emit("chat-message", payload);
    });

    // ── Vitals push (real-time dashboard) ─────────────────
    socket.on("vitals-update", (data) => {
      io.to(`patient-${data.patientId}`).emit("vitals-update", data);
    });

    // ── Emergency alert ───────────────────────────────────
    socket.on("emergency-sos", (data) => {
      io.emit("emergency-alert", { ...data, from: userId });
      console.log(`🚨 EMERGENCY SOS from user ${userId}`);
    });

    // ── AI Scribe transcript stream ───────────────────────
    socket.on("scribe-line", ({ roomId, speaker, text }) => {
      io.to(roomId).emit("scribe-line", {
        speaker,
        text,
        timestamp: new Date().toISOString(),
      });
    });

    // ── Disconnect ────────────────────────────────────────
    socket.on("disconnect", () => {
      userSocketMap.delete(userId);
      activeRooms.forEach((sockets, roomId) => {
        if (sockets.has(socket.id)) {
          sockets.delete(socket.id);
          socket.to(roomId).emit("peer-left", { socketId: socket.id, userId });
        }
      });
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) throw new Error("Socket.IO not initialised");
  return io;
};

const getSocketByUserId = (userId) => {
  const socketId = userSocketMap.get(userId);
  return socketId ? io.sockets.sockets.get(socketId) : null;
};

module.exports = { initSocket, getIO, getSocketByUserId, activeRooms };
