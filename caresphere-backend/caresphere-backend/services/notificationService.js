// services/notificationService.js — In-app & socket notifications
const { getIO, getSocketByUserId } = require("../config/socket");

/**
 * Emit an in-app notification to a specific user.
 * Falls back gracefully if user isn't connected.
 */
const notifyUser = (userId, event, payload) => {
  try {
    const io = getIO();
    const socket = getSocketByUserId(String(userId));

    if (socket) {
      socket.emit(event, { ...payload, timestamp: new Date().toISOString() });
      return true;
    }

    // User offline — broadcast to room (will be missed, but logged)
    io.to(`user-${userId}`).emit(event, {
      ...payload,
      timestamp: new Date().toISOString(),
    });
    return false;
  } catch {
    // Socket not yet initialised (e.g., during tests) — silently skip
    return false;
  }
};

/**
 * Broadcast an emergency alert to ALL connected doctors.
 */
const broadcastEmergency = (alertData) => {
  try {
    const io = getIO();
    io.emit("emergency-alert", {
      ...alertData,
      timestamp: new Date().toISOString(),
    });
    console.log(`🚨 Emergency broadcast sent for patient ${alertData.patientId}`);
  } catch {
    console.error("⚠️  Could not broadcast emergency — socket not initialised");
  }
};

/**
 * Notify all participants in a consultation room.
 */
const notifyRoom = (roomId, event, payload) => {
  try {
    const io = getIO();
    io.to(roomId).emit(event, { ...payload, timestamp: new Date().toISOString() });
  } catch {
    // silent
  }
};

/**
 * Push a real-time vitals update to the patient's dashboard room.
 */
const pushVitalsUpdate = (patientId, vitalsData) => {
  try {
    const io = getIO();
    io.to(`patient-${patientId}`).emit("vitals-update", {
      ...vitalsData,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // silent
  }
};

module.exports = { notifyUser, broadcastEmergency, notifyRoom, pushVitalsUpdate };
