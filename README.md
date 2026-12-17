<div align="center">

# CloudSense-AI

### Multi-Tenant Industrial Predictive Maintenance & Anomaly Detection AIaaS

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-Isolation%20Forest-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)](https://scikit-learn.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=0B1220)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL%20%2F%20SQLite-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)

*Real-time sensor ingestion, per-asset Isolation Forest anomaly detection, automated incident alerting, and multi-tenant governance — delivered as an Industrial AI-as-a-Service platform.*

</div>

---

## Overview

**CloudSense-AI** enables manufacturing and industrial organizations to detect abnormal equipment behavior before unplanned downtime occurs — without writing custom ML pipelines.

Every tenant receives an isolated workspace to register machinery with dynamic sensor schemas, upload historical CSV datasets, train machine-specific **Isolation Forest** models, stream live telemetry over REST, and triage automated anomaly alerts. A dedicated **Super Admin Governance Portal** provides platform owners with cross-tenant observability, account suspension controls, and Global Catalog management.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Vite Frontend<br/>(Vercel)"] -->|HTTPS + JWT Bearer| API["FastAPI REST API<br/>(Render)"]
    SIM["Edge / Telemetry Simulator<br/>(telemetry_simulator.py)"] -->|POST /telemetry| API

    subgraph Backend ["CloudSense-AI Core"]
        API --> AUTH["Auth & RBAC<br/>(PBKDF2 + JWT)"]
        API --> ML["ML Engine<br/>(StandardScaler + IsolationForest)"]
        API --> GOV["Super Admin<br/>Governance"]
    end

    API <--> DB[("Aiven PostgreSQL /<br/>Local SQLite")]
    ML <--> MODELS[("Trained Models<br/>machine_id.joblib")]
```

---

## Key Capabilities

### Industrial AIaaS & ML Pipeline
- **No-Code Per-Machine Training**: Upload historical sensor CSVs via multipart upload (`POST /machines/{id}/upload-csv`) with **client-side pre-flight schema & numeric validation**, then train dedicated `StandardScaler` + `IsolationForest` models (`POST /machines/{id}/train-model`).
- **Real-Time Anomaly Scoring**: Score live sensor vectors (`POST /machines/{id}/telemetry` or `/predict`) into `NORMAL` / `ANOMALY` classifications with continuous `anomaly_score` decision values.
- **Automated Incident Loop**: Every `ANOMALY` reading persists to the database and automatically creates an `OPEN` alert (`HIGH` severity) ready for operator triage (`OPEN` → `ACKNOWLEDGED` → `RESOLVED`).

### Tenant Operations Portal
- **Fleet Overview Dashboard**: Organization KPIs, Recharts *Prediction Trends*, *Prediction Distribution* donut chart, *Machine Analytics* bar breakdown, and live alert queue.
- **Dynamic Asset Registry**: Register machines from Global Catalog or tenant-private categories (`GET /machine-types`), switch between **Table** and **Grid** views, manage lifecycle status (`active`, `inactive`, `maintenance` — auto-activating from `inactive` on training or telemetry), inspect trajectories (`Last 15 / 30 / All`), export prediction CSVs, and delete assets cleanly.
- **Live Telemetry Console**: Dynamic sensor cards, multi-sensor time-series chart with trace isolation, synchronized anomaly score timeline (`0.0` threshold), *"Fill from Latest"* quick-test controls, and visibility-aware 5s Auto-Sync.
- **Workspace UX**: Motion-fade launch splash, post-login `"Welcome <Company Name>"` transition, `Ctrl+K` global search, live `/health` API engine indicator, and in-app email/password updates.

### Super Admin Governance Portal (`super_admin`)
- **Role-Separated Control Plane**: Dedicated governance interface (`/super-admin/tenants`, `/super-admin/catalog`) completely separated from tenant operations.
- **Multi-Tenant Directory**: Platform-wide KPIs, account **Suspend / Reactivate** enforcement (`is_active`), and **Read-Only Support Inspection** of any tenant's users, machines, and alerts.
- **Global Catalog & Role Protection**: `super_admin` curates shared Global Catalog categories (`organization_id = NULL`), while company admins can create private categories visible only inside their own organization.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, React Router DOM v6, Axios, Recharts, Lucide React, React Hot Toast |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, `psycopg[binary]`, `python-jose` (JWT), PBKDF2-HMAC-SHA256 |
| **Machine Learning** | Scikit-learn (`IsolationForest`, `StandardScaler`), Pandas, NumPy, Joblib |
| **Database & Hosting** | Aiven PostgreSQL (Production) / SQLite (Local Dev), Render (Backend), Vercel (Frontend) |

---

## Project Structure

```text
CloudSense-AI/
├── backend/
│   ├── app/
│   │   ├── auth/routes.py               # Registration, JWT login & credential updates
│   │   ├── core/
│   │   │   ├── config.py                # Env-driven Settings (DATABASE_URL, CORS_ORIGINS, MODEL_DIR)
│   │   │   ├── database.py              # SQLAlchemy engine (PostgreSQL & SQLite)
│   │   │   ├── dependencies.py          # JWT guard, suspension check, require_admin & require_super_admin
│   │   │   └── security.py              # PBKDF2 hashing & JWT encode/decode
│   │   ├── machines/
│   │   │   ├── routes.py                # Scoped machine categories, CRUD, status & deletion
│   │   │   └── data_routes.py           # CSV upload, ML training, telemetry, alerts & analytics
│   │   ├── ml/anomaly_detection.py      # Isolation Forest training, prediction & cleanup
│   │   ├── models/                      # Organization, User, Machine, MachineType, SensorReading, Prediction, Alert
│   │   ├── schemas/                     # Pydantic request/response contracts
│   │   ├── super_admin/routes.py        # Tenant governance & Global Catalog endpoints
│   │   └── main.py                      # FastAPI app, CORS, migrations & seeding
│   ├── datasets/heater_historical_data.csv
│   ├── simulation/telemetry_simulator.py
│   ├── create_super_admin.py            # CLI bootstrap for super_admin accounts
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/                         # Axios client & modular API clients
│   │   ├── components/                  # Layout shell, Recharts, modals, splash & welcome transitions
│   │   ├── context/AuthContext.jsx      # Auth session, role flags & welcome transition state
│   │   ├── pages/                       # Tenant pages + SuperAdminTenants & SuperAdminCatalog
│   │   ├── routes/                      # ProtectedRoute, TenantRoute & SuperAdminRoute
│   │   └── utils/                       # Token storage, CSV pre-flight parser & formatters
│   ├── .env.example
│   ├── vercel.json                      # Vercel SPA rewrite configuration
│   └── package.json
└── render.yaml                          # Render Blueprint for backend deployment
```

---

## Quick Start (Local Development)

### Prerequisites
- **Python 3.11+**
- **Node.js 18+**

### 1. Start the FastAPI Backend
```bat
cd /d d:\CloudSense-AI\backend
python -m venv venv
venv\Scripts\python.exe -m pip install -r requirements.txt
venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **API Base**: `http://127.0.0.1:8000/api/v1`
- **Swagger Docs**: `http://127.0.0.1:8000/docs`
- **Health Check**: `http://127.0.0.1:8000/health`

### 2. Start the React Frontend
```bat
cd /d d:\CloudSense-AI\frontend
npm.cmd install
npm.cmd run dev
```
- Open **`http://localhost:5173`** *(use `localhost:5173` to match the default `CORS_ORIGINS` setting)*.

### 3. Bootstrap a Super Admin (Optional)
```bat
cd /d d:\CloudSense-AI\backend
venv\Scripts\python.exe create_super_admin.py --create --email dev@cloudsense.ai --password "YourStrongPassword" --name "Platform Admin"
```
Or promote an existing account:
```bat
venv\Scripts\python.exe create_super_admin.py --promote existing@company.com
```

---

## End-to-End Test Walkthrough

1. **Onboard a Company**: Register at `/register` (password min 8 chars) and sign in at `/login`.
2. **Register a Machine**: Go to **Machines → Register Machine**, select *Industrial Heater*, and enable `temperature`, `current`, and `voltage`.
3. **Upload & Train**: Open **Data Management**, select the machine, upload `backend/datasets/heater_historical_data.csv`, verify the pre-flight preview, and click **Train ML Model**.
4. **Test Live Telemetry & Alerts**:
   - Send a manual spike on **Predictions** (e.g., `temperature: 150`, `current: 12`, `voltage: 220`) to trigger an `ANOMALY` and an `OPEN` alert in **Alerts**, **or**
   - Run the edge simulator while toggling **Auto-Sync On (5s)** in the UI:
     ```bat
     cd /d d:\CloudSense-AI\backend
     venv\Scripts\python.exe simulation\telemetry_simulator.py
     ```

---

## Cloud Deployment (Aiven + Render + Vercel)

| Service | Role | Key Settings |
| :--- | :--- | :--- |
| **Aiven** | Managed PostgreSQL | Copy the Service URI (`postgres://...?sslmode=require`) |
| **Render** | FastAPI Backend (`render.yaml`) | Root: `backend` • Build: `pip install -r requirements.txt` • Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT` • Env: `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS` |
| **Vercel** | React SPA (`frontend/vercel.json`) | Root: `frontend` • Framework: `Vite` • Env (`Config`): `VITE_API_BASE_URL=https://<your-render-app>.onrender.com/api/v1` |

To initialize a `super_admin` in your live Aiven PostgreSQL database from Command Prompt:
```bat
cd /d d:\CloudSense-AI\backend
set "DATABASE_URL=YOUR_AIVEN_SERVICE_URI"
venv\Scripts\python.exe create_super_admin.py --create --email your-email@gmail.com --password "YourStrongPassword" --name "Platform Admin"
```

---

## API Reference (`/api/v1`)

<details>
<summary><strong>Authentication & Account Security</strong></summary>

| Method & Endpoint | Description |
| :--- | :--- |
| `POST /auth/register` | Register a new tenant organization and admin user |
| `POST /auth/login` | Authenticate and receive JWT bearer token + role |
| `PATCH /auth/credentials` | Update display name, login email, or password (requires `current_password`) |

</details>

<details>
<summary><strong>Machine Management & Scoped Categories</strong></summary>

| Method & Endpoint | Description |
| :--- | :--- |
| `GET /machine-types` | List Global Catalog + current organization's private categories |
| `POST /machine-types` | Create a private category (or Global Catalog category if `super_admin`) |
| `GET /machines`, `POST /machines` | List or register machines for the current organization |
| `GET /machines/{machine_id}` | Fetch details for a single machine |
| `PATCH /machines/{machine_id}/status` | Update status (`active`, `inactive`, `maintenance`) |
| `DELETE /machines/{machine_id}` | Delete machine and cascade-remove readings, predictions, alerts & model file |

</details>

<details>
<summary><strong>ML Training, Live Telemetry, Alerts & Dashboard</strong></summary>

| Method & Endpoint | Description |
| :--- | :--- |
| `POST /machines/{machine_id}/upload-csv` | Upload historical CSV (`multipart/form-data`, `file`) |
| `POST /machines/{machine_id}/train-model` | Train per-machine Isolation Forest model (`>= 10` readings) |
| `POST /machines/{machine_id}/telemetry` | Ingest reading, score anomaly, auto-activate & auto-alert |
| `POST /machines/{machine_id}/predict` | Score sensor payload without storing a reading |
| `GET /machines/{machine_id}/predictions` | Retrieve chronological prediction history |
| `GET /alerts` | List organization alerts |
| `PATCH /alerts/{alert_id}/status` | Transition alert to `ACKNOWLEDGED` or `RESOLVED` |
| `GET /dashboard/summary` | Organization KPI summary |
| `GET /dashboard/prediction-trends` | Daily normal/anomaly/total counts |
| `GET /dashboard/machine-analytics` | Per-machine reading, prediction & open alert counts |

</details>

<details>
<summary><strong>Super Admin Governance (<code>super_admin</code> role required)</strong></summary>

| Method & Endpoint | Description |
| :--- | :--- |
| `GET /super-admin/overview` | Platform-wide organization, asset & alert totals |
| `GET /super-admin/tenants` | List all organizations with activity & usage counts |
| `PATCH /super-admin/tenants/{org_id}/status` | Suspend or reactivate an organization (`is_active`) |
| `GET /super-admin/tenants/{org_id}/inspect` | Read-only support snapshot (users, machines & alerts) |
| `GET / POST / PATCH / DELETE /super-admin/machine-types` | Manage Global Catalog and audit private categories |

</details>
