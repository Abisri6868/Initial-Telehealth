# CareSphere Backend — API Documentation & Frontend Integration Guide

## Base URL
```
Development:  http://localhost:5000/api
Production:   https://your-domain.com/api
```

## Authentication
All protected routes require:
```
Authorization: Bearer <accessToken>
```

---

## 1. AUTH ENDPOINTS

### POST `/auth/register/patient`
**Frontend page:** Registration/Signup page (patient flow)

**Request:**
```json
{
  "firstName": "Aisha",
  "lastName": "Khan",
  "email": "aisha@example.com",
  "password": "Patient@1234",
  "phone": "+91-9876543210",
  "dateOfBirth": "1990-05-15",
  "gender": "female"
}
```
**Response 201:**
```json
{
  "success": true,
  "message": "Patient registered successfully.",
  "data": {
    "user": { "_id": "...", "firstName": "Aisha", ... },
    "accessToken": "eyJhbGci...",
    "refreshToken": "eyJhbGci...",
    "role": "patient"
  }
}
```

---

### POST `/auth/register/doctor`
**Frontend page:** Registration/Signup page (doctor flow)

**Request:**
```json
{
  "firstName": "Arjun",
  "lastName": "Mehta",
  "email": "dr.arjun@example.com",
  "password": "Doctor@1234",
  "phone": "+91-9876543210",
  "specialization": "Cardiology",
  "licenseNumber": "MH-CARD-2019-001"
}
```
**Response 201:** Same structure as patient registration.

---

### POST `/auth/login`
**Frontend page:** Login page

**Request:**
```json
{
  "email": "aisha@example.com",
  "password": "Patient@1234",
  "role": "patient"
}
```
**Response 200:**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "user": { "_id": "...", "firstName": "Aisha", ... },
    "accessToken": "eyJhbGci...",
    "refreshToken": "eyJhbGci...",
    "role": "patient"
  }
}
```

---

### GET `/auth/me` 🔒
**Frontend page:** Any page needing current user context (Navbar, Dashboard)

**Response 200:**
```json
{
  "success": true,
  "data": { "user": { ... }, "role": "patient" }
}
```

---

### POST `/auth/refresh-token`
**Frontend:** Called automatically by Axios interceptor when 401 received.

**Request:** `{ "refreshToken": "eyJhbGci..." }`

**Response 200:** `{ "data": { "accessToken": "..." } }`

---

### POST `/auth/logout` 🔒
**Frontend page:** Navbar logout button

**Response 200:** `{ "success": true, "message": "Logged out successfully." }`

---

## 2. APPOINTMENT ENDPOINTS

### GET `/appointments/available-slots` 🔒
**Frontend page:** Book Appointment page — slot picker calendar

**Query params:** `?doctorId=<id>&date=2025-06-15`

**Response 200:**
```json
{
  "data": [
    { "startTime": "09:00", "endTime": "09:30", "isAvailable": true },
    { "startTime": "09:30", "endTime": "10:00", "isAvailable": false }
  ]
}
```

---

### POST `/appointments` 🔒 (Patient only)
**Frontend page:** Book Appointment form

**Request:**
```json
{
  "doctorId": "664abc123...",
  "appointmentDate": "2025-06-15",
  "startTime": "10:00",
  "endTime": "10:30",
  "appointmentType": "consultation",
  "consultationType": "video",
  "symptoms": "Chest pain, shortness of breath"
}
```
**Response 201:** Full appointment object with populated doctor & patient.

**Error 409:** Slot collision detected — show "Slot already booked" message.

---

### GET `/appointments` 🔒
**Frontend page:** Patient Dashboard (My Appointments) / Doctor Dashboard

**Query params:** `?status=pending&date=2025-06-15&page=1&limit=10`

**Response 200:** Array of appointments with doctor/patient populated.

---

### GET `/appointments/:id` 🔒
**Frontend page:** Appointment Detail modal/page

---

### PATCH `/appointments/:id/cancel` 🔒
**Frontend page:** Appointment card → Cancel button

**Request:** `{ "reason": "Personal emergency" }`

---

### PATCH `/appointments/:id/reschedule` 🔒
**Frontend page:** Reschedule modal (your Collision Detection UI)

**Request:**
```json
{
  "appointmentDate": "2025-06-20",
  "startTime": "11:00",
  "endTime": "11:30"
}
```
**Error 409:** Collision detected at new slot.

---

### PATCH `/appointments/:id/complete` 🔒 (Doctor only)
**Frontend page:** Doctor's appointment list → Mark as Complete

---

## 3. MEDICAL RECORD ENDPOINTS

### POST `/medical-records` 🔒 (Doctor only)
**Frontend page:** Doctor's appointment view → Add Clinical Notes

**Request:**
```json
{
  "patientId": "664abc...",
  "appointmentId": "664def...",
  "recordType": "consultation",
  "diagnosis": "Hypertensive Heart Disease",
  "symptoms": "Chest tightness, fatigue",
  "treatment": "Amlodipine 5mg OD",
  "clinicalNotes": "Patient shows improvement...",
  "followUpInstructions": "Return in 2 weeks",
  "vitalSigns": [{
    "bloodPressure": "140/90",
    "heartRate": 82,
    "temperature": 37.0,
    "oxygenSaturation": 98
  }]
}
```
> 🔐 `diagnosis`, `symptoms`, `treatment`, `clinicalNotes`, `followUpInstructions` are encrypted at rest with AES-256.

---

### GET `/medical-records` 🔒
**Frontend page:** Patient — Health Records tab; Doctor — Patient records list

**Query params:** `?recordType=consultation&page=1&limit=10`

---

### GET `/medical-records/:id` 🔒
**Frontend page:** Medical Record Detail view

> Access denied (403) if not patient owner, treating doctor, or shared doctor.

---

### PUT `/medical-records/:id` 🔒 (Doctor only)
**Frontend page:** Edit Clinical Notes form

---

## 4. PRESCRIPTION ENDPOINTS

### POST `/prescriptions` 🔒 (Doctor only)
**Frontend page:** Doctor's Prescription Writer

**Request:**
```json
{
  "patientId": "664abc...",
  "appointmentId": "664def...",
  "medications": [
    {
      "name": "Amlodipine",
      "dosage": "5mg",
      "frequency": "Once daily",
      "duration": "30 days",
      "instructions": "Take in the morning after food"
    }
  ],
  "diagnosis": "Stage 1 Hypertension",
  "validUntil": "2025-07-15"
}
```

---

### GET `/prescriptions` 🔒
**Frontend page:** Patient — My Prescriptions; Doctor — Issued Prescriptions

**Query params:** `?status=active&page=1&limit=10`

---

### GET `/prescriptions/:id` 🔒
**Frontend page:** Prescription Detail / Print View

---

### PATCH `/prescriptions/:id/cancel` 🔒 (Doctor only)
**Frontend page:** Doctor's prescription list → Cancel

---

## 5. DOCTOR ENDPOINTS

### GET `/doctors` (Public)
**Frontend page:** Find a Doctor page

**Query params:** `?specialization=Cardiology&search=Arjun&page=1&limit=12`

---

### GET `/doctors/specializations` (Public)
**Frontend page:** Find a Doctor — filter dropdown

**Response:** `{ "data": ["Cardiology", "Dermatology", "General Medicine", ...] }`

---

### GET `/doctors/:id` (Public)
**Frontend page:** Doctor Profile page

---

### PUT `/doctors/profile/me` 🔒 (Doctor only)
**Frontend page:** Doctor — Edit Profile

---

### PUT `/doctors/availability/me` 🔒 (Doctor only)
**Frontend page:** Doctor — Manage Availability (your Doctor Availability Validation UI)

**Request:**
```json
{
  "availability": [
    {
      "day": "monday",
      "isAvailable": true,
      "slots": [
        { "startTime": "09:00", "endTime": "13:00" },
        { "startTime": "15:00", "endTime": "18:00" }
      ]
    }
  ]
}
```

---

## 6. PATIENT ENDPOINTS

### GET `/patients/profile` 🔒 (Patient only)
**Frontend page:** Patient — My Profile

---

### PUT `/patients/profile` 🔒 (Patient only)
**Frontend page:** Patient — Edit Profile

---

### GET `/patients/:id` 🔒 (Doctor only)
**Frontend page:** Doctor — View Patient Profile during consultation

---

## 7. AUDIT LOG ENDPOINTS (Your Compliance Module)

### GET `/audit` 🔒
**Frontend page:** Compliance Dashboard — Audit Log tab

**Query params:** `?action=MEDICAL_RECORD_VIEWED&module=medical_records&severity=critical&startDate=2025-01-01&endDate=2025-12-31&page=1&limit=20`

**Response:**
```json
{
  "data": [
    {
      "_id": "...",
      "userId": "...",
      "userRole": "doctor",
      "userName": "Dr. Arjun Mehta",
      "action": "MEDICAL_RECORD_VIEWED",
      "module": "medical_records",
      "description": "Medical record accessed",
      "ipAddress": "192.168.1.1",
      "containsPHI": true,
      "severity": "info",
      "status": "success",
      "createdAt": "2025-06-11T10:30:00Z"
    }
  ],
  "meta": { "total": 1250, "page": 1, "limit": 20, "pages": 63 }
}
```

---

### GET `/audit/compliance` 🔒
**Frontend page:** Compliance Dashboard — Summary/Stats tab (HIPAA, GDPR, SOC 2 panels)

**Response:**
```json
{
  "data": {
    "totalLogs": 1250,
    "criticalAlerts": 2,
    "failedActions": 5,
    "phiAccesses": 340,
    "moduleBreakdown": [
      { "_id": "medical_records", "count": 450 },
      { "_id": "appointments", "count": 380 }
    ],
    "recentCritical": [ ... ],
    "complianceStatus": {
      "HIPAA": "compliant",
      "GDPR": "compliant",
      "HL7_FHIR_R4": "compliant",
      "SOC2_TYPE_II": "compliant"
    }
  }
}
```

---

## HTTP STATUS CODES

| Code | Meaning |
|------|---------|
| 200  | OK |
| 201  | Created |
| 400  | Bad Request / Validation Error |
| 401  | Unauthorized (no/invalid token) |
| 403  | Forbidden (wrong role) |
| 404  | Resource Not Found |
| 409  | Conflict (duplicate / slot collision) |
| 422  | Unprocessable Entity (validation) |
| 429  | Rate Limit Exceeded |
| 500  | Internal Server Error |

---

## FRONTEND INTEGRATION — AXIOS SETUP

```javascript
// src/services/api.js
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach token automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const { data } = await axios.post(
          `${api.defaults.baseURL}/auth/refresh-token`,
          { refreshToken }
        );
        localStorage.setItem('accessToken', data.data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(originalRequest);
      } catch {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
```

```javascript
// src/services/authService.js
import api from './api';

export const loginPatient = (credentials) =>
  api.post('/auth/login', { ...credentials, role: 'patient' });

export const loginDoctor = (credentials) =>
  api.post('/auth/login', { ...credentials, role: 'doctor' });

export const registerPatient = (data) =>
  api.post('/auth/register/patient', data);

export const registerDoctor = (data) =>
  api.post('/auth/register/doctor', data);

export const getMe = () => api.get('/auth/me');
export const logout = () => api.post('/auth/logout');
```

```javascript
// src/services/appointmentService.js
import api from './api';

export const getAvailableSlots = (doctorId, date) =>
  api.get('/appointments/available-slots', { params: { doctorId, date } });

export const bookAppointment = (data) =>
  api.post('/appointments', data);

export const getAppointments = (params) =>
  api.get('/appointments', { params });

export const cancelAppointment = (id, reason) =>
  api.patch(`/appointments/${id}/cancel`, { reason });

export const rescheduleAppointment = (id, data) =>
  api.patch(`/appointments/${id}/reschedule`, data);
```

```javascript
// src/services/auditService.js  — for your Compliance module
import api from './api';

export const getAuditLogs = (params) =>
  api.get('/audit', { params });

export const getComplianceSummary = () =>
  api.get('/audit/compliance');
```

---

## REACT ENV VARIABLE
Add to your frontend `.env`:
```
VITE_API_URL=http://localhost:5000/api
```
