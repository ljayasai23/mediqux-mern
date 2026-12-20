# 🏥 MediQuX — Security-Hardened MERN Healthcare & EHR Platform

[![Stack](https://img.shields.io/badge/Stack-MERN%20(MongoDB%20%7C%20Express%20%7C%20React%20%7C%20Node)-10b981.svg)]()
[![HIPAA Security Rule](https://img.shields.io/badge/Compliance-HIPAA%20§%20164.312-blue.svg)](https://www.hhs.gov/hipaa/for-professionals/security/index.html)
[![OWASP Top 10](https://img.shields.io/badge/Security-OWASP%20Top%2010%20Hardened-green.svg)](https://owasp.org/www-project-top-ten/)
[![OWASP LLM Top 10](https://img.shields.io/badge/AI%20Security-OWASP%20LLM01%20%7C%20LLM07%20Guarded-red.svg)](https://owasp.org/www-project-top-ten-for-large-language-model-applications/)
[![Backend Tests](https://img.shields.io/badge/Tests-116%2F116%20Passing-brightgreen.svg)]()

> **Frigga Cloud Labs Technical Task — Full-Stack MERN & Security Engineering**  
> **Project:** MediQuX — Security-Hardened MERN Healthcare & Electronic Health Record (EHR) Platform  
> **Architecture:** MongoDB 7 + Mongoose 8 • Express 5 • React 18 + Vite 5 • Node.js 24 • Docker Compose

---

## 📖 Project Overview

**MediQuX** is a security-hardened Electronic Health Record (EHR) and clinical operations platform built on the **MERN stack (MongoDB, Express.js, React.js, Node.js)**. It enables clinics, hospitals, and healthcare providers to manage patient charts, appointments, prescriptions, medical conditions, lab reports, diagnostic studies, and AI-assisted symptom triage under strict **HIPAA § 164.312** and **OWASP** security controls.

Key security engineering highlights include:
- **Object-Level Authorization (BOLA/IDOR Prevention):** Patients can only access their own records; doctors and administrators have scoped clinical and oversight access.
- **NoSQL Injection & API Hardening:** `express-mongo-sanitize` in-place sanitization for `req.body`, `req.params`, and `req.query`, alongside `helmet`, strict `cors` origin whitelisting, and `express-rate-limit` brute-force protection.
- **Cryptographic Integrity Sealing:** Deterministic SHA-256 HMAC signatures (`INTEGRITY_SECRET`) with constant-time verification (`crypto.timingSafeEqual`) to detect unauthorized tampering of clinical records.
- **Tamper-Evident Audit Logging:** Centralized structured audit trail recording actor, role, action, resource, HTTP status, and client IP to both MongoDB (`AuditLog`) and JSONL log files.
- **AI Clinical Gateway Guardrails:** Prompt-injection filtering (OWASP LLM01) and backend-enforced tool authorization (OWASP LLM07) ensuring the AI assistant has zero direct database access.

---

## ✨ Features & Functionality

### 1. Role-Based Access Control (RBAC) & Authentication
- **JWT Bearer Authentication** (`jsonwebtoken`) with `bcryptjs` password hashing and role claims (`admin`, `doctor`, `patient`).
- **Role-Scoped UI & API Enforcement:**
  - **Admin:** Full platform administration, user management (`/api/users`), institution/doctor directory mutations, and audit log inspection (`/api/audit`).
  - **Doctor:** Clinical directory access, patient chart management, appointments, prescriptions, lab results, and diagnostic studies.
  - **Patient:** Scoped personal health summary, own appointments, active medications/prescriptions, lab reports, and AI symptom triage.

### 2. Clinical & Operational Modules
- **Dashboard:** Role-aware clinical overview with quick navigation across modules.
- **Patients:** Demographics, emergency contacts, diagnosis/allergy tracking, and object-level IDOR protection.
- **Doctors & Institutions:** Healthcare provider profiles, credentials/licenses, and clinic/hospital affiliations.
- **Appointments:** Scheduling, visit types, and status tracking (`Scheduled`, `Confirmed`, `In-Progress`, `Completed`, `Cancelled`).
- **Conditions & Medications:** ICD-supported condition catalog and drug inventory database.
- **Prescriptions:** Medication ordering with SHA-256 HMAC integrity verification.
- **Lab Reports & Diagnostic Studies:** Lab panel values, test results, and file uploads (`/uploads` protected behind `authenticateToken`).

### 3. AI Clinical Assistant Guardrails (`/api/ai/chat`)
- **Zero Direct DB Access:** The AI assistant communicates only through structured, backend-authorized tool calls (`triage_symptom_inquiry`, `fetch_patient_medications`, `request_appointment_booking`).
- **Prompt Injection Defense (OWASP LLM01):** Gateway-level adversarial pattern filtering rejects jailbreak and instruction-override attempts with HTTP `400`.
- **Cross-Tenant Tool Guard (OWASP LLM07):** Backend independently validates caller identity and `patientId` ownership before executing any tool.

### 4. Audit Logs & Observability
- **Dual-Sink Audit Trail:** Logs every PHI access, authentication event, and AI gateway interaction to MongoDB (`AuditLog`) and structured logs (`backend/logs/`).
- **Admin Audit Console:** Dedicated React view (`AuditLogs.jsx`) for inspecting security and access events.

---

## 🛠️ Technologies Used

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Database** | MongoDB 7 + Mongoose `^8.9.5` | Document persistence, schema validation, indexes, and Atlas/local support |
| **Backend** | Node.js `>=24.0.0` + Express `^5.2.1` | REST API server, middleware pipeline, and static/upload serving |
| **Frontend** | React `^18.3.1` + Vite `^5.4.11` + React Router `^6.28.0` | Modular SPA with Bootstrap 5 (`^5.3.3`) and `lucide-react` icons |
| **Security** | `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `jsonwebtoken`, `bcryptjs` | Security headers, CORS whitelist, rate limiting, NoSQL sanitization, JWT & hashing |
| **Testing** | Jest `^30.4.2` + Supertest `^7.0.0` + `mongodb-memory-server` `^10.1.4` | Isolated in-memory MongoDB integration, route, middleware, and security tests |
| **Containers** | Docker & Docker Compose | Multi-container orchestration (`mongo:7`, `backend`, `frontend`) |

---

## 🏛️ Application Architecture

### Folder Structure

```text
mediqux-mern/
├── backend/
│   ├── server.js                    # Express 5 app, Helmet, CORS, rate limiting, mongoSanitize, routes
│   ├── seed_users.js                # Demo user & clinical data seeder for MongoDB
│   ├── jest.config.js               # Jest test runner configuration
│   ├── entrypoint.sh                # Container startup script
│   ├── src/
│   │   ├── database/
│   │   │   └── db.js                # Mongoose connection manager (MONGODB_URI) & offline detection
│   │   ├── middleware/
│   │   │   ├── auth.js              # JWT verification, RBAC guards, patient IDOR ownership checks
│   │   │   └── audit.js             # HIPAA § 164.312(b) audit logging middleware
│   │   ├── models/                  # Mongoose schemas (User, Patient, Doctor, Institution,
│   │   │                            # Appointment, Medication, Prescription, PatientMedication,
│   │   │                            # MedicalCondition, TestResult, LabValue, LabPanel,
│   │   │                            # LabPanelParameter, DiagnosticStudy, AuditLog)
│   │   ├── routes/                  # Express routers (auth, users, patients, doctors, institutions,
│   │   │                            # appointments, conditions, medications, prescriptions,
│   │   │                            # test-results, diagnostic-studies, ai, audit)
│   │   ├── services/
│   │   │   └── ai-assistant.js      # AI Clinical Gateway with prompt injection & tool auth guards
│   │   └── utils/
│   │       ├── integrity.js         # SHA-256 HMAC record signing & timing-safe verification
│   │       └── logger.js            # Structured security & application logger
│   └── tests/
│       ├── helpers/mongoMemory.js   # mongodb-memory-server lifecycle helper
│       ├── middleware/              # Auth middleware unit tests
│       ├── routes/                  # Supertest API route tests (11 suites)
│       ├── security/                # HIPAA & OWASP regression suite (BOLA, HMAC, AI guardrails)
│       └── utils/                   # Logger tests
├── frontend/
│   ├── index.html                   # Vite SPA entry HTML
│   ├── vite.config.js               # Dev server & /api, /uploads proxy to http://localhost:3000
│   ├── Dockerfile                   # Multi-stage Vite production build + Nginx
│   └── src/
│       ├── App.jsx                  # React Router routes & protected route wrapping
│       ├── main.jsx                 # React root mount
│       ├── context/AuthContext.jsx  # JWT session state, RBAC flags, light/dark theme toggle
│       ├── services/api.js          # Fetch wrapper with Bearer token, 401 handling, JSON/FormData/blob
│       ├── hooks/useAlert.js        # Alert notification state hook
│       ├── components/              # Layout.jsx, ProtectedRoute.jsx, Modal.jsx, AlertMessage.jsx
│       ├── pages/                   # Login, Dashboard, Patients, Doctors, Appointments,
│       │                            # Institutions, Medications, Prescriptions, Conditions,
│       │                            # LabReports, DiagnosticStudies, AuditLogs, Users, AiAssistant
│       └── styles/styles.css        # Custom healthcare theme styles
├── screenshots/                     # UI screenshots (01_dashboard.png .. 12_users.png)
├── docker-compose.yml               # MongoDB 7 + Backend + Frontend orchestration
├── .env.example                     # Environment variable template (no real secrets)
├── .gitignore                       # Ignores node_modules/, .env, dist/, logs/, uploads/, coverage/
└── README.md
```

### Request & Data Flow

```text
React SPA (Vite :5173 / Nginx :8080)
   │  HTTPS / REST JSON (Authorization: Bearer <JWT>)
   ▼
Express 5 API (:3000)
   ├── 1. Helmet Security Headers & Strict CORS Whitelist (ALLOWED_ORIGINS)
   ├── 2. express-rate-limit (API: 300 req/15m, Auth: 20 req/15m)
   ├── 3. express-mongo-sanitize (in-place NoSQL operator stripping)
   ├── 4. JWT Auth & RBAC / BOLA Ownership Middleware (auth.js)
   ├── 5. Route Handler / AI Clinical Gateway (ai-assistant.js)
   ├── 6. SHA-256 HMAC Integrity Engine (integrity.js) & Audit Middleware (audit.js)
   ▼
MongoDB 7 / Atlas via Mongoose ODM (MONGODB_URI)
```

---

## ⚙️ Setup, Installation & Run Instructions

### Prerequisites
- **Node.js** v24.x (or v20+/v22+ LTS) and **npm**
- **MongoDB 7** (Local installation, Docker container, or **MongoDB Atlas** cluster)
- **Docker & Docker Compose** (optional, for containerized deployment)

### 1. Environment Configuration
Copy the root environment template and configure your secrets:

```bash
cp .env.example .env
```

Key variables in `.env` (see [`.env.example`](.env.example)):
- `PORT`: Backend server port (default `3000`)
- `MONGODB_URI`: MongoDB connection string (local `mongodb://127.0.0.1:27017/mediqux_db`, Docker `mongodb://mongo:27017/mediqux_db`, or Atlas `mongodb+srv://...`)
- `JWT_SECRET`: Cryptographically random secret (minimum 32 characters)
- `INTEGRITY_SECRET`: Cryptographically random HMAC-SHA256 secret (minimum 32 characters)
- `ALLOWED_ORIGINS`: Comma-separated list of allowed frontend origins

### 2. Option A — Run Locally (Local MongoDB or MongoDB Atlas)

**Start MongoDB locally** (skip if using MongoDB Atlas and setting `MONGODB_URI` in `.env`):
```bash
docker run -d --name mediqux_mongo -p 27017:27017 mongo:7
```

**Install dependencies, seed demo users, and start the Backend:**
```bash
cd backend
npm install
npm run db:seed
npm start
```
The Express API will listen on `http://localhost:3000`.

**Install dependencies and start the React Frontend (in a separate terminal):**
```bash
cd frontend
npm install
npm run dev
```
The Vite dev server will start on `http://localhost:5173` and proxy `/api` and `/uploads` requests to `http://localhost:3000`.

To create a production frontend bundle:
```bash
cd frontend
npm run build
```

### 3. Option B — Run with Docker Compose

Ensure `.env` is configured at the repository root, then start all services (`mongo`, `backend`, `frontend`):
```bash
docker compose up -d
```
- Frontend UI: `http://localhost:8080`
- Backend API: `http://localhost:3000/api`
- MongoDB 7: internal `mediqux_network` (`mongo:27017`)

---

## 🧪 Test Execution

The backend test suite uses **Jest**, **Supertest**, and **`mongodb-memory-server`** so all tests run hermetically without requiring an external MongoDB instance:

```bash
cd backend
npm test
```

### Verified Test & Build Results

**Backend (`cd backend && npm test`):**
```text
Test Suites: 14 passed, 14 total
Tests:       116 passed, 116 total
Snapshots:   0 total
Time:        23.904 s
```
Suites verified: `auth.test.js` (middleware & route), `users.test.js`, `patients.test.js`, `doctors.test.js`, `institutions.test.js`, `appointments.test.js`, `conditions.test.js`, `medications.test.js`, `prescriptions.test.js`, `test-results.test.js`, `diagnostic-studies.test.js`, `logger.test.js`, and `security_controls.test.js`.

**Frontend (`cd frontend && npm run build`):**
```text
vite v5.4.21 building for production...
✓ 1608 modules transformed.
dist/index.html                   1.30 kB │ gzip:   0.82 kB
dist/assets/index-DhVZKtnf.css  236.94 kB │ gzip:  32.25 kB
dist/assets/index-CSoXn6D2.js   423.45 kB │ gzip: 108.84 kB
✓ built in 13.06s
```

---

## ⚠️ Known Limitations

1. **AI Clinical Gateway Uses Deterministic Rule-Based Triage:** `backend/src/services/ai-assistant.js` implements structured tool execution and prompt-injection filtering without a live external LLM API key requirement, so responses are deterministic rather than generative.
2. **Demo & Assessment Endpoints Present in `server.js`:** `/api/demo/tokens` and `/api/vulnerable/patients` remain intentionally mounted in `server.js` for security assessment and Burp Suite demonstration; they should be disabled or removed before any public production deployment.
3. **Standalone In-Memory Fallback Seed:** `server.js` includes `global.STANDALONE_PATIENTS_DB` for offline/demo resilience when MongoDB is disconnected, which is non-persistent across restarts.
4. **Local File Storage for Uploads:** Uploaded clinical documents are stored on the local filesystem (`backend/uploads/`) rather than encrypted object storage (e.g., S3 with KMS), which limits horizontal multi-instance scaling without shared volumes.
5. **No Automated Frontend E2E Suite:** While the backend has 116 passing Jest + Supertest tests and the React frontend compiles cleanly via `vite build`, browser-level E2E tests (e.g., Playwright/Cypress) are not yet configured.

---

## 📸 Screenshots & Demo

UI screenshots are available in [`screenshots/`](screenshots/) and documented in [`SCREENSHOTS.md`](SCREENSHOTS.md):

| Dashboard | Login | Patients |
| :---: | :---: | :---: |
| ![Dashboard](screenshots/01_dashboard.png) | ![Login](screenshots/02_login.png) | ![Patients](screenshots/03_patients.png) |

| Appointments | Prescriptions | Lab Reports |
| :---: | :---: | :---: |
| ![Appointments](screenshots/06_appointments.png) | ![Prescriptions](screenshots/09_prescriptions.png) | ![Lab Reports](screenshots/10_lab_reports.png) |

### Demo Personas (seeded via `npm run db:seed`)

| Role | Username | Password | Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `Admin123!` | Full administration, user management, and audit logs |
| **Doctor** | `ghouse` | `Doctor123!` | Clinical directory, patient consultations, prescriptions, labs |
| **Patient** | `alice` | `Patient123!` | Personal health summary, own medications, AI symptom triage |

---

## 🤖 AI Development Experience (Code0 VS Code Extension `frigga.code0`)

The following 4 structured task entries document the AI-assisted MERN migration and hardening workflow using the **Code0 VS Code Extension (`frigga.code0`)**, ready for independent developer verification notes:

### Task 1: Backend Database Migration (PostgreSQL/Sequelize → MongoDB/Mongoose)
- **Objective:** Replace `pg` and `sequelize` with `mongoose` (`^8.9.5`) and `express-mongo-sanitize` across `backend/src/models/`, `backend/src/database/db.js`, `backend/src/routes/`, and `docker-compose.yml` (`mongo:7`).
- **AI Assistance:** Generated Mongoose schemas with indexes/validation, updated route queries, and configured `mongodb-memory-server` test helpers.
- **Developer Verification Notes (verified 2026-12-20):**
  - `backend/src/models/Patient.js` holds demographics only (names `required`, `trim`, `maxlength`; email regex + `lowercase`; `gender` enum), with indexes on `{last_name, first_name}` and `email`, and a `toJSON`/`toObject` transform that maps `_id` → string `id` and drops `__v`.
  - Patient ownership is **not** stored on `Patient`; it lives on `User.patient_id` (`ObjectId`, `ref: 'Patient'`) in `backend/src/models/User.js`, alongside `role` (enum `admin | user | doctor | patient`).
  - Installed versions confirmed in `backend/node_modules`: express 5.2.1, express-mongo-sanitize 2.2.0, helmet 8.3.0, express-rate-limit 8.6.2.
  - Full `npm test` (14 suites / 116 tests) was **not** re-run in this pass; only `security_controls.test.js` was (see Task 2).

### Task 2: Security Controls & HIPAA § 164.312 Preservation
- **Objective:** Preserve JWT authentication, RBAC/BOLA ownership checks, SHA-256 HMAC integrity sealing (`backend/src/utils/integrity.js`), tamper-evident audit logging, and Express 5-compatible NoSQL injection sanitization (`express-mongo-sanitize`).
- **AI Assistance:** Audited route handlers for stack-trace leaks and verified `security_controls.test.js` regression coverage.
- **Developer Verification Notes (verified 2026-12-20):**
  - `npx jest tests/security/security_controls.test.js --verbose` → `Tests: 9 passed, 9 total`. It covers: BOLA/IDOR on `authorizePatientAccess` (own record 200, another patient's record 403, admin 200), HMAC determinism, HMAC tamper detection (`20mg` → `200mg` rejected), prompt-injection blocking, AI-tool cross-tenant blocking, and benign symptom triage (Orthopedics).
  - RBAC flow (`backend/src/middleware/auth.js`): `authenticateToken` verifies the Bearer JWT. When MongoDB is connected it reloads `role`, `is_active` and `patient_id` from `User`; when MongoDB is offline it trusts the JWT claims as-is. Next, `requireRole`/`requireAdmin`/`requireDoctorOrAdmin` gate by role, and `authorizePatientAccess` / `authorizePrescriptionAccess` let admin/doctor through but require `req.user.patientId` to match the target for patients. `addPatientFilter` scopes `GET /api/patients` to the caller's own record. Every denial writes an audit event.
  - Sanitization (`backend/server.js:119-125`): checked with a Supertest probe on Express 5.2.1. `req.body` operators are stripped (`{"username":{"$ne":"x"}}` → `{"username":{}}`). `mongoSanitize.sanitize(req.query)` has **no effect**, because Express 5's `req.query` is a getter that re-parses on each read (`node_modules/express/lib/request.js:217`). `?username[$ne]=x` comes through as the literal key `"username[$ne]"`. That is harmless only because Express 5's default `simple` query parser never builds nested objects. `req.params` is empty at app level, so that call is a no-op too.
  - Helmet is on, but with `contentSecurityPolicy: false` (`server.js:96-99`). Rate limits: `authLimiter` allows 20 requests per 15 min on `/api/auth`, and `apiLimiter` allows 300 per 15 min on the protected routes, mounted before `authenticateToken`. `/uploads` has no limiter.
  - **Gap found:** `server.js:11` sets a hard-coded `JWT_SECRET` fallback before `auth.js` loads (`server.js:139`). That fallback stops the production fail-fast check in `auth.js:18-25` from firing, so a deployment without `JWT_SECRET` starts with a secret that is published in the repo.
  - **Gap found:** an expired or invalid token gets **403** (`auth.js:62`). The frontend only logs out on **401** (`frontend/src/services/api.js:29`), so an expired session shows "Invalid or expired token" errors instead of returning to login. Confirmed with a Supertest probe: an expired JWT gave `403 {"success":false,"error":"Invalid or expired token"}`.

### Task 3: Frontend Migration (Vanilla HTML/JS → React 18 + Vite 5 SPA)
- **Objective:** Convert legacy static HTML/JS pages into a modular React SPA (`frontend/src/pages/`, `AuthContext.jsx`, `api.js`, `Layout.jsx`) with Bootstrap 5, `lucide-react`, and Vite `/api` proxy.
- **AI Assistance:** Scaffolded React Router routes, role-based navigation visibility, and reusable modal/alert components.
- **Developer Verification Notes (verified 2026-12-20, code review only):**
  - `frontend/src/context/AuthContext.jsx` stores the JWT and user in `localStorage` (`authToken`, `user`). On load it drops a stored token that does not look like a JWT (3 segments, ≥ 50 chars), but it does not check expiry client-side. `login`/`signup` save the session only when `res.success && res.data.token`.
  - `frontend/src/services/api.js` adds `Authorization: Bearer <token>` to every request. On a **401** from a non-`/auth/` endpoint it calls the `logout` callback registered by `AuthContext` and throws. A 403 is thrown as an ordinary error (see the 401/403 gap under Task 2).
  - Because the token is in `localStorage` and the backend disables Helmet CSP, any XSS could read the token.
  - `npm run build` and the role-based UI flows were **not** re-run in this pass.

### Task 4: Containerization, Environment Hygiene & Documentation
- **Objective:** Update `docker-compose.yml`, `.gitignore`, `.env.example`, and `README.md` for reproducible local, Atlas, and Docker deployments without leaking secrets.
- **AI Assistance:** Synchronized environment templates (`MONGODB_URI`, `JWT_SECRET`, `INTEGRITY_SECRET`, `PORT`, `ALLOWED_ORIGINS`) and compiled architecture/verification documentation.
- **Developer Verification Notes:** _Not verified yet: `docker compose up -d` and the `.env.example` review were not part of the 2026-12-20 pass._
