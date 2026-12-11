# MEDISPHERE — Integrated Hospital Management and Operations System

A complete, production-oriented MERN + Socket.IO platform (**MediSphere – Integrated Hospital Management and Operations System**) for hospital care coordination, outpatient appointments, live queue telemetry, inpatient bed & ward operations, surgical theatre management, and modular operational intelligence.

## Architecture & Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router DOM, Lucide React, Axios, Recharts, React Hook Form, Zod, Socket.IO Client.
- **Backend:** Node.js, Express.js, MongoDB + Mongoose, JWT Authentication, bcrypt, Zod validation, Socket.IO, Helmet, CORS.
- **Role-Based Portals (6 Roles):**
  1. **Patient** (`#F5F1E8` warm cream & `#174B3C` forest green portal): Doctor discovery, slot booking, rescheduling/cancellation, live queue tracker, notifications, health records, prescriptions, lab reports, billing status.
  2. **Doctor**: Weekly schedule & overrides, consultation calendar, authorized patient histories, consultation recording, prescription creation, lab ordering & physician review.
  3. **Nurse**: Ward & bed readiness, atomic patient transfers, inpatient nursing task checklists, shift roster.
  4. **Receptionist**: Patient appointment desk, walk-in registration & triage, patient check-in, sequential queue token generation.
  5. **Department Head**: Staff availability, department workload & appointment demand analytics, shift schedule review.
  6. **Administrator** (`#102B2B` deep teal & `#193B3A` command center): Live Hospital Command Center, Patient Flow, Bed & Ward Management, Workforce Shifts, Department Management, Operation Theatres, Users & RBAC, Audit Logs, Predictive Analytics (human-in-the-loop recommendations), Emergency Scenario Simulation, Operational Reports, and System Settings.

## Folder Structure

```text
MEDISPHERE/ (workspace: HOSPITAL NEXUS)
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/                 # env, db, cors, roles
│       ├── controllers/            # health, auth, users, departments, doctors, appointments, queue, notifications, clinical, operations, intelligence
│       ├── middleware/             # protect, authorize, validate, errorHandler, notFound
│       ├── models/                 # User, Patient, Doctor, Staff, Department, Appointment, DoctorSchedule, QueueToken, Notification, Consultation, Prescription, LabReport, Bed, Admission, Shift, OperationTheatre, AuditLog, SystemSettings, OperationalRecommendation
│       ├── routes/                 # /api/v1/*
│       ├── services/
│       │   └── intelligence/       # Modular rule-based engines (demandForecast, bottleneck, recommendations, simulation)
│       ├── socket/                 # Authenticated Socket.IO rooms & real-time events
│       ├── utils/                  # ApiError, ApiResponse, asyncHandler, jwt, timeSlots, seed
│       └── validators/             # Zod schemas
└── frontend/
    ├── .env.example
    ├── package.json
    ├── tailwind.config.js
    └── src/
        ├── App.jsx
        ├── context/                # AuthContext
        ├── components/             # layout/*, ui/*, auth/*, appointments/*
        ├── config/                 # roles.js
        ├── pages/                  # RoleSelectionPage, LoginPage, RegisterPage, ProfilePage, dashboards/*, patient/*, doctor/*, nurse/*, receptionist/*, departmentHead/*, admin/*
        ├── services/               # api, healthService, authService, usersService, appointmentsService, queueService, clinicalService, operationsService, intelligenceService, socketService
        └── styles/
```

## Setup & Running Locally

### 1. Environment Variables
- Copy `backend/.env.example` to `backend/.env` and configure `MONGODB_URI` (default database: `medisphere`, e.g. `mongodb://127.0.0.1:27017/medisphere`), `JWT_SECRET`, and `PORT`.
- Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_BASE_URL`, `VITE_SOCKET_URL`).

### 2. Backend
```bash
cd backend
npm install
npm run seed
npm run dev
```

*(If migrating existing data from the legacy `hospital_nexus` database to `medisphere` without deleting the old database, run `npm run migrate:db` inside `backend/`.)*

### 3. Frontend
```bash
cd frontend
npm install
npm run dev
```

## Development Seed Accounts (`npm run seed`)
Default seed password: `NexusPass#2026` (override via `SEED_DEFAULT_PASSWORD`)

- **Patient:** `patient@hospitalnexus.org`
- **Doctor (Cardiology):** `doctor@hospitalnexus.org` *(also `priya.nair@hospitalnexus.org`, `samuel.alvarez@hospitalnexus.org`)*
- **Nurse:** `nurse@hospitalnexus.org`
- **Receptionist:** `reception@hospitalnexus.org`
- **Department Head:** `depthead@hospitalnexus.org`
- **Administrator:** `admin@hospitalnexus.org`
