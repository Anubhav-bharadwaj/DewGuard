# DewGuard — Hyperlocal Crop Risk & Indoor Condensation Intelligence

> **Detect the risk. Protect the harvest.**

DewGuard is a unified environmental risk intelligence platform built with **Next.js App Router**, **TypeScript**, **Python**, **Open-Meteo**, and **AWS serverless infrastructure**. It pairs two specialized monitoring modules under one transparent architecture:

1. **Crop Guard** — Monitors hyperlocal weather (`temperature_2m`, `relative_humidity_2m`, `dew_point_2m`, `wind_speed_10m`, `cloud_cover`, `precipitation`, optional `soil_temperature_0cm`) to deliver explainable **dew likelihood**, **frost condition**, and **crop-stage vulnerability** assessments.
2. **Indoor Guard** — Evaluates indoor temperature, relative humidity, Magnus-Tetens dew point, and wall/window surface margins to identify **condensation risk** and **mould-conducive moisture persistence**.

---

## Core Design Principles

- **Explainability:** Every risk gauge pairs a rule-based `0–100` index with contributing physical factors and contextual preventive actions.
- **Scientific Honesty:**
  - `2m` air temperature is explicitly distinguished from crop-leaf surface temperature.
  - High indoor humidity reports **mould-conducive moisture persistence**, never biological mould detection.
  - Rule-based `0–100` indicators are clearly disclosed as decision-support bands, not calibrated statistical probabilities.
- **No Silent Mock Fallback:** Live API failures surface explicit error/retry states rather than silently substituting mock readings.

---

## System Architecture

```mermaid
flowchart LR
  UI["Next.js App Router Frontend"] -->|HTTPS JSON| GW["API Gateway HTTP API / Local /api/* Bridge"]
  GW --> LAMBDA["Python Risk & Weather Backend (Flask / AWS Lambda)"]
  LAMBDA --> OM["Open-Meteo Forecast API"]
  LAMBDA --> CROP["Crop Risk Engine (dew, frost, crop_vulnerability)"]
  LAMBDA --> INDOOR["Indoor Risk Engine (dewpoint, condensation, mould_conditions)"]
  LAMBDA --> DB["DynamoDB / Local JSON Store (Profiles, History, Alerts)"]
  LAMBDA --> SNS["Amazon SNS (Opt-in DewGuardAlerts)"]
  EB["Amazon EventBridge (Opt-in Schedule)"] --> LAMBDA
  LAMBDA --> CW["Amazon CloudWatch Logs"]
```

---

## Technology Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Radix UI (`shadcn/ui` patterns), Lucide React, Recharts, Framer Motion
- **Backend & Risk Engines:** Python 3.13, Pydantic v2, Flask, `httpx`
- **Weather Data:** [Open-Meteo Forecast API](https://open-meteo.com/en/docs)
- **AWS Infrastructure (SAM):** API Gateway HTTP API v2, AWS Lambda, DynamoDB (`PAY_PER_REQUEST`), Amazon SNS, Amazon EventBridge, CloudWatch Logs, AWS Budgets (`infra/template.yaml`)

---

## Implemented Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page introducing Crop Guard, Indoor Guard, and monitoring principles |
| `/dashboard` | Unified overview dashboard with live weather, module summaries, 24h chart & alerts |
| `/crop-guard` | Farm plot & custom-coordinate dew/frost monitoring with 24h hourly risk timeline |
| `/indoor-guard` | Room condensation & mould-conducive monitoring with interactive sensor tester |
| `/analytics` | Persisted risk history audit log & score trend charts |
| `/alerts` | Severity-filtered environmental alerts with 6h deduplication and acknowledgement |
| `/profiles` | Create & manage Crop Guard farm plots and Indoor Guard room profiles |
| `/settings` | Temperature units (`°C`/`°F`), default location, notification rules & SNS opt-in |

---

## Local Setup & Commands

### 1. Frontend (Next.js + Built-in Python Bridge)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. By default (when `NEXT_PUBLIC_DEWGUARD_API_URL` is unset in `.env.local`), Next.js `/api/*` routes execute the Python engines and Open-Meteo integration directly.

### 2. Standalone Python Backend API (Optional)

```bash
pip install -r backend/requirements.txt
python -m backend.api
```

Listens on `http://127.0.0.1:8000`. To point the Next.js frontend to the standalone Python API or a deployed AWS API Gateway endpoint, copy `.env.example` to `.env.local` and set:

```env
NEXT_PUBLIC_DEWGUARD_API_URL=http://127.0.0.1:8000
```

### 3. Production Build

```bash
npm run build
npm run start
```

---

## Testing & Verification

```bash
# Python strict static type check
mypy backend --strict --config-file backend/pyproject.toml

# Python unit, API, Lambda/DynamoDB, and scientific validation tests (48 tests)
python -m unittest discover -s backend/tests -v

# Frontend unit tests, TypeScript check, and ESLint
npm test
npx tsc --noEmit
npm run lint
```

See [docs/SCIENTIFIC_VALIDATION.md](docs/SCIENTIFIC_VALIDATION.md) for DewGuard's mathematical formulas, sensor tolerance assumptions, and validation scenario matrix.

---

## AWS Serverless Deployment

Infrastructure templates, least-privilege IAM definitions, and step-by-step deployment commands live in:

- [infra/template.yaml](infra/template.yaml)
- [infra/samconfig.toml](infra/samconfig.toml)
- [infra/README.md](infra/README.md)

Security & cost controls:
- **Zero AWS keys in frontend code** — browser requests only hit API Gateway (`NEXT_PUBLIC_DEWGUARD_API_URL`).
- **Least-privilege IAM** — Lambda execution role is scoped strictly to `DewGuardProfiles`, `DewGuardRiskHistory`, and `DewGuardAlerts`.
- **Cost safety** — DynamoDB `PAY_PER_REQUEST`, 14-day CloudWatch log retention, EventBridge disabled by default (`EnableScheduledChecks=false`), and a `$5/month` AWS Budget template.

---

## Hackathon Demo & Submission

See [docs/HACKATHON_SUBMISSION_CHECKLIST.md](docs/HACKATHON_SUBMISSION_CHECKLIST.md) for the demo walkthrough sequence and final submission checklist.
