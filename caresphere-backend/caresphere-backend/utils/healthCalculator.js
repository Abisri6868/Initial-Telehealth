// utils/healthCalculator.js — Auto health-status logic

/**
 * Determine health status from vitals.
 * Returns one of: "critical", "warning", "normal"
 */
const calculateHealthStatus = ({ heartRate, systolic, diastolic, spo2, temperatureF }) => {
  const issues = [];

  // ── Heart Rate ─────────────────────────────────────────────
  if (heartRate !== undefined) {
    if (heartRate < 40 || heartRate > 150) issues.push("critical");
    else if (heartRate < 60 || heartRate > 100) issues.push("warning");
    else issues.push("normal");
  }

  // ── Blood Pressure ─────────────────────────────────────────
  if (systolic !== undefined && diastolic !== undefined) {
    if (systolic >= 180 || diastolic >= 120) issues.push("critical");
    else if (systolic >= 140 || diastolic >= 90) issues.push("warning");
    else if (systolic < 90 || diastolic < 60) issues.push("warning");
    else issues.push("normal");
  }

  // ── SpO2 ───────────────────────────────────────────────────
  if (spo2 !== undefined) {
    if (spo2 < 90) issues.push("critical");
    else if (spo2 < 95) issues.push("warning");
    else issues.push("normal");
  }

  // ── Temperature (Fahrenheit) ───────────────────────────────
  if (temperatureF !== undefined) {
    if (temperatureF >= 104 || temperatureF < 95) issues.push("critical");
    else if (temperatureF >= 100.4) issues.push("warning");
    else issues.push("normal");
  }

  if (issues.includes("critical")) return "critical";
  if (issues.includes("warning")) return "warning";
  return "normal";
};

/**
 * Human-readable interpretation of vitals.
 */
const interpretVitals = (vitals) => {
  const status = calculateHealthStatus({
    heartRate: vitals.heartRate,
    systolic: vitals.bloodPressure?.systolic,
    diastolic: vitals.bloodPressure?.diastolic,
    spo2: vitals.spo2,
    temperatureF: vitals.temperature,
  });

  const messages = {
    critical: "⚠️  Critical readings detected. Immediate medical attention required.",
    warning:  "🔶 Some vitals are outside normal range. Monitor closely.",
    normal:   "✅ All vitals are within normal range.",
  };

  return { status, message: messages[status] };
};

module.exports = { calculateHealthStatus, interpretVitals };
