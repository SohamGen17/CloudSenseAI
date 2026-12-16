# CloudSense-AI

**CloudSense-AI** is a multi-tenant Industrial AIaaS predictive maintenance platform built with **FastAPI**, **Scikit-learn (Isolation Forest)**, **React**, **Tailwind CSS**, and **Recharts**. It ingests historical and live machine telemetry, trains per-asset anomaly detection models, and tracks equipment alerts across isolated organization workspaces.

---

## Tech Stack

### Backend (`backend/`)
- **Framework**: Python 3.11+, FastAPI, Uvicorn
- **Database & ORM**: SQLAlchemy, SQLite (`backend/cloudsense.db`)
- **Authentication**: JWT Bearer (`python-jose`, `passlib` / `bcrypt`)
- **Machine Learning**: Scikit-learn (`IsolationForest`, `StandardScaler`), Pandas, NumPy, Joblib

### Frontend (`frontend/`)
- **Core**: React 18, Vite 6, JavaScript, React Router DOM v6
- **Styling & UI**: Tailwind CSS v3, Lucide React, React Hot Toast
- **Data & Visualization**: Axios, Recharts

---

## Project Structure

```text
CloudSense-AI/
├── backend/
│   ├── app/
│   │   ├── auth/routes.py             # Tenant registration & JWT login
│   │   ├── core/                      # Config, SQLite DB, JWT security & deps
│   │   ├── machines/
│   │   │   ├── routes.py              # Machine types, CRUD, status, deletion
│   │   │   └── data_routes.py         # CSV upload, ML train, telemetry, alerts, dashboard
│   │   ├── ml/anomaly_detection.py    # Isolation Forest training & scoring
│   │   ├── models/                    # Organization, User, Machine, SensorReading, Prediction, Alert
│   │   ├── schemas/                   # Pydantic request/response schemas
│   │   └── main.py                    # FastAPI app, CORS, table init & machine type seeding
│   ├── datasets/heater_historical_data.csv
│   ├── simulation/telemetry_simulator.py
│   ├── trained_models/                # Per-machine .joblib model artifacts
│   ├── migrate_db.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/                       # Axios client & domain API modules
    │   ├── components/                # Layout shell, charts, modals, alerts table, intro overlays
    │   ├── context/AuthContext.jsx    # JWT session & post-login welcome transition state
    │   ├── pages/                     # Login, Register, Dashboard, Machines, MachineDetails,
    │   │                              # DataManagement, Predictions, Alerts, Settings
    │   ├── routes/ProtectedRoute.jsx
    │   └── utils/                     # Auth storage, CSV pre-flight parser, formatters
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    └── vite.config.js
```

---

## Core Capabilities

- **Multi-Tenant Authentication**: Company onboarding (`/register`) and JWT-authenticated login (`/login`), with a **CloudSense-AI** motion-fade launch intro and post-login `"Welcome <Company Name>"` workspace transition.
- **Fleet Overview Dashboard (`/dashboard`)**: Organization KPIs (machines, sensor readings, normal/anomaly predictions, open alerts), Recharts visualizations (*Prediction Trends*, *Prediction Distribution*, *Machine Analytics*), and recent alerts with inline triage.
- **Machine Management (`/machines`, `/machines/:id`)**:
  - Register equipment dynamically from backend `supported_parameters` (`GET /machine-types`).
  - Table and Grid card fleet views, status filtering, and lifecycle updates (`active`, `inactive`, `maintenance`) — machines also auto-activate from `inactive` when trained or receiving live telemetry.
  - Full asset deletion (`DELETE /machines/{machine_id}`) cleaning up readings, predictions, alerts, and saved `.joblib` model files.
  - Per-machine anomaly trajectory windowing (`Last 15 / Last 30 / All`) and CSV history export.
- **Historical Data Management (`/data-management`)**: 3-step ML pipeline stepper, downloadable CSV header templates, client-side pre-flight CSV preview/validation, multipart CSV upload, and per-machine Isolation Forest training.
- **Live Telemetry Monitoring (`/predictions`)**: Dynamic sensor cards and manual test-reading form, multi-sensor telemetry stream chart with isolatable traces, anomaly score timeline, visibility-aware 5s Auto-Sync, and prediction history.
- **Alert Center (`/alerts`) & Settings (`/settings`)**: Filterable incident queue (`OPEN` → `ACKNOWLEDGED` → `RESOLVED`), tenant session metadata, `Ctrl+K` global machine/module search, and live `/health` API diagnostics.

---

## Getting Started

### Prerequisites
- **Python 3.11+**
- **Node.js 18+** (verified with Node v22.14.0 & npm 10.9.2)

### 1. Run the Backend API
```powershell
cd backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- API base URL: `http://127.0.0.1:8000/api/v1`
- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

### 2. Run the Frontend App
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
*(In PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`; in Command Prompt, `npm run dev` works directly.)*

Open **`http://localhost:5173`** in your browser. (`localhost:5173` matches the FastAPI CORS configuration in `backend/app/main.py`.)

To build the production bundle:
```powershell
cd frontend
npm.cmd run build
```

---

## Quick End-to-End Walkthrough

1. **Register & Sign In**: Create an organization account at `/register` (password minimum 8 characters), then sign in at `/login`.
2. **Register a Machine**: Open **Machines** → **Register Machine**, choose *Industrial Heater*, and select `temperature`, `current`, and `voltage`.
3. **Upload Historical CSV & Train Model**: Open **Data Management**, select your machine, upload `backend/datasets/heater_historical_data.csv`, and click **Train ML Model** (requires at least 10 readings).
4. **Stream Live Telemetry & Trigger Alerts**:
   - Submit test vectors on **Predictions** (e.g., `temperature: 150`, `current: 12`, `voltage: 220` to trigger an `ANOMALY` and generate an `OPEN` alert), or
   - Run the edge simulator in a third terminal while toggling **Auto-Sync On (5s)** in the UI:
     ```powershell
     cd backend
     .\venv\Scripts\python.exe simulation\telemetry_simulator.py
     ```

---

## API Reference (`/api/v1`)

| Domain | Method & Path | Description |
| :--- | :--- | :--- |
| **Auth** | `POST /auth/register` | Register organization & admin user |
| **Auth** | `POST /auth/login` | Authenticate & obtain JWT bearer token |
| **Machines** | `GET /machine-types` | List machine categories & `supported_parameters` |
| **Machines** | `GET /machines`, `POST /machines` | List or register organization machines |
| **Machines** | `GET /machines/{machine_id}` | Retrieve single machine details |
| **Machines** | `PATCH /machines/{machine_id}/status` | Set status (`active`, `inactive`, `maintenance`) |
| **Machines** | `DELETE /machines/{machine_id}` | Delete machine, telemetry, alerts & model file |
| **ML & Data** | `POST /machines/{machine_id}/upload-csv` | Upload historical CSV (`multipart/form-data`, `file`) |
| **ML & Data** | `POST /machines/{machine_id}/train-model` | Train per-machine Isolation Forest model |
| **Telemetry** | `POST /machines/{machine_id}/telemetry` | Ingest live reading, score & auto-alert |
| **Telemetry** | `POST /machines/{machine_id}/predict` | Score sensor payload without storing reading |
| **Telemetry** | `GET /machines/{machine_id}/predictions` | Retrieve machine prediction history |
| **Alerts** | `GET /alerts` | List organization anomaly alerts |
| **Alerts** | `PATCH /alerts/{alert_id}/status` | Update alert (`ACKNOWLEDGED` or `RESOLVED`) |
| **Dashboard** | `GET /dashboard/summary` | Fleet, telemetry, prediction & alert metrics |
| **Dashboard** | `GET /dashboard/prediction-trends` | Daily normal/anomaly/total prediction counts |
| **Dashboard** | `GET /dashboard/machine-analytics` | Per-machine readings, predictions & open alerts |
