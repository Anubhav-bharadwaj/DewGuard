# DewGuard — Hyperlocal Crop Risk & Indoor Condensation Intelligence

> **Detect the risk. Protect the harvest.**

![DewGuard Preview](public/images/readme-preview.jpg)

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
- **Database & Storage:** Local JSON store (`LocalDatabaseService`) in development; **Amazon DynamoDB** (`DewGuardProfiles`, `DewGuardRiskHistory`, `DewGuardAlerts`) in AWS
- **AI & Voice Assistant (DewBot):** Groq Chat Completions (`openai/gpt-oss-120b` default) + ElevenLabs Text-to-Speech (optional, with browser SpeechSynthesis fallback)
- **AWS Infrastructure (SAM):** API Gateway HTTP API v2, AWS Lambda, DynamoDB (`PAY_PER_REQUEST`), Amazon SNS, Amazon EventBridge, CloudWatch Logs, AWS Budgets (`infra/template.yaml`)

---

## Implemented Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page introducing Crop Guard, Indoor Guard, and interactive system workflow |
| `/dashboard` | Unified overview dashboard with live weather, module summaries, 24h chart & alerts |
| `/crop-guard` | Farm plot, city search & custom-coordinate dew/frost monitoring with 24h timeline |
| `/indoor-guard` | Room condensation & mould-conducive monitoring with persistent logged hygrometer telemetry |
| `/analytics` | Persisted risk history audit log & score trend charts |
| `/dewbot` | Voice-enabled AI assistant (`DewBot`) grounded in live weather & active location preferences |
| `/alerts` | Severity-filtered environmental alerts with 6h deduplication and acknowledgement |
| `/profiles` | Create & manage Crop Guard farm plots (with real coordinates) and Indoor Guard room profiles |
| `/settings` | Custom operator profiles, custom default location (city search/GPS), units (`°C`/`°F`), alerts & SNS opt-in |

---

## Local Setup & Commands

### 1. Environment Configuration

Copy `.env.example` to `.env.local` and configure any optional keys (never commit `.env.local`):

```env
# Optional external backend URL (leave empty to use built-in Next.js /api/* bridge)
NEXT_PUBLIC_DEWGUARD_API_URL=

# Optional server-side Groq API key for DewBot
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b

# Optional server-side ElevenLabs TTS credentials for DewBot voice replies
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL_ID=eleven_flash_v2_5
```

### 2. Frontend (Next.js + Built-in Python Bridge)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. By default (when `NEXT_PUBLIC_DEWGUARD_API_URL` is unset in `.env.local`), Next.js `/api/*` routes execute the Python engines and Open-Meteo integration directly.

### 3. Standalone Python Backend API (Optional)

```bash
pip install -r backend/requirements.txt
python -m backend.api
```

Listens on `http://127.0.0.1:8000`. Set `NEXT_PUBLIC_DEWGUARD_API_URL=http://127.0.0.1:8000` (or your deployed AWS API Gateway URL) in `.env.local` to connect directly to it.

### 4. Production Build

```bash
npm run build
npm run start
```

---

## Testing & Verification

```bash
# Python strict static type check
mypy backend --strict --config-file backend/pyproject.toml

# Python unit, API, Lambda/DynamoDB, and scientific validation tests (49 tests)
python -m unittest discover -s backend/tests -v

# Frontend unit tests, TypeScript check, and ESLint
npm test
npx tsc --noEmit
npm run lint
```

---

## AWS Serverless Deployment (`infra/template.yaml`)

1. Authenticate with a least-privilege IAM user (`aws configure`, default region `ap-south-1`). Never use root credentials or commit AWS keys.
2. Validate, build, and deploy with AWS SAM:

```bash
sam validate --template-file infra/template.yaml
sam build --template-file infra/template.yaml --use-container
sam deploy --config-file infra/samconfig.toml \
  --parameter-overrides EnvironmentName=dev AlertEmail=you@example.com EnableScheduledChecks=false MonthlyBudgetUsd=5
```

3. Confirm the SNS subscription email sent by AWS, then copy the `ApiEndpointUrl` output into `NEXT_PUBLIC_DEWGUARD_API_URL` in `.env.local` or your frontend hosting settings.
4. Tail logs or clean up resources after testing:

```bash
sam logs -n DewGuardApiFunction --stack-name dewguard-dev --tail
sam delete --stack-name dewguard-dev --region ap-south-1
```

Security & cost controls:
- **Zero AWS keys in frontend code** — browser requests only hit API Gateway (`NEXT_PUBLIC_DEWGUARD_API_URL`).
- **Least-privilege IAM** — Lambda execution role is scoped strictly to `DewGuardProfiles`, `DewGuardRiskHistory`, and `DewGuardAlerts`.
- **Cost safety** — DynamoDB `PAY_PER_REQUEST`, 14-day CloudWatch log retention, EventBridge disabled by default (`EnableScheduledChecks=false`), and a `$5/month` AWS Budget template.
