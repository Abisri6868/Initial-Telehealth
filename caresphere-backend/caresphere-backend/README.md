# 🏥 CareSphere Backend

Production-ready Node.js + Express + MongoDB backend for the CareSphere Telemedicine & EHR Application.

---

## Quick Start

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)

### 1. Install Dependencies
```bash
cd caresphere-backend
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```
Edit `.env`:
```env
MONGO_URI=mongodb://localhost:27017/caresphere
JWT_SECRET=your_super_secret_jwt_key_minimum_32_chars!
AES_ENCRYPTION_KEY=CareSphereAES256Key123456789012!
```

### 3. Seed Sample Data
```bash
npm run seed
```
Creates 3 doctors + 2 patients with credentials:
- **Doctors** — password: `Doctor@1234`
- **Patients** — password: `Patient@1234`

### 4. Start the Server
```bash
npm run dev    # development (nodemon)
npm start      # production
```
Server starts on `http://localhost:5000`

Health check: `GET http://localhost:5000/api/health`

---

## Project Structure

```
caresphere-backend/
├── server.js                  # Entry point
├── .env.example               # Environment template
├── package.json
│
├── config/
│   └── db.js                  # MongoDB connection
│
├── models/                    # Mongoose schemas
│   ├── Patient.js
│   ├── Doctor.js
│   ├── Appointment.js
│   ├── MedicalRecord.js       # AES-256 encrypted fields
│   ├── Prescription.js
│   └── AuditLog.js            # HIPAA/GDPR compliance log
│
├── controllers/               # Business logic (MVC)
│   ├── authController.js
│   ├── appointmentController.js  # Collision detection here
│   ├── medicalRecordController.js
│   ├── prescriptionController.js
│   ├── doctorController.js
│   ├── patientController.js
│   └── auditController.js     # Compliance dashboard data
│
├── routes/                    # Express routers
│   ├── authRoutes.js
│   ├── appointmentRoutes.js
│   ├── medicalRecordRoutes.js
│   ├── prescriptionRoutes.js
│   ├── doctorRoutes.js
│   ├── patientRoutes.js
│   └── auditRoutes.js
│
├── middleware/
│   ├── auth.js                # JWT protect + authorize(role)
│   ├── auditLogger.js         # req.audit() helper + createAuditLog()
│   ├── errorHandler.js        # Global error + 404
│   ├── validate.js            # express-validator result checker
│   └── validators.js          # Validation rule sets
│
├── utils/
│   ├── encryption.js          # AES-256 encrypt/decrypt
│   ├── jwt.js                 # Token generate/verify
│   └── apiResponse.js         # successResponse / errorResponse
│
└── scripts/
    └── seedData.js            # Sample data seeder
```

---

## Security Features

| Feature | Implementation |
|---------|---------------|
| Password hashing | bcrypt (salt rounds: 12) |
| Authentication | JWT (access 7d + refresh 30d) |
| Medical data encryption | AES-256 via crypto-js |
| Route protection | JWT middleware + role-based authorize() |
| Request rate limiting | express-rate-limit (100 req/15min; 10 for auth) |
| Security headers | helmet.js |
| Input validation | express-validator |
| CORS | Whitelist via CORS_ORIGINS env var |

---

## Compliance

- **HIPAA** — All PHI access is logged with `containsPHI: true`
- **GDPR** — User data operations are audit-logged
- **HL7 FHIR R4** — Noted in audit log compliance standards
- **SOC 2 Type II** — Complete tamper-proof audit trail in AuditLog collection

---

## Connect with React Frontend

1. Add to your React project's `.env`:
   ```
   VITE_API_URL=http://localhost:5000/api
   ```

2. Copy the Axios setup from `API_DOCS.md` into `src/services/api.js`

3. Copy the service files and use them in your components:
   ```javascript
   import { getComplianceSummary } from '../services/auditService';
   // In your Compliance dashboard component
   const { data } = await getComplianceSummary();
   ```

4. **CORS:** The backend already allows `http://localhost:3000` and `http://localhost:5173` (Vite). Add your production domain to `CORS_ORIGINS` in `.env`.
