# DewGuard — Hackathon Submission & Demo Checklist

Use this checklist before finalizing your public submission (aligned with Blueprint Sections 14.4 & 14.5).

---

## 1. Pre-Submission Checklist

- [ ] **Public GitHub Repository:** Push clean commits (`node_modules/`, `.next/`, `.env*`, `.aws-sam/`, and `backend/.data/` are excluded via `.gitignore`).
- [ ] **Live Frontend + Backend Deployment (if submitting hosted URLs):**
  - Deploy AWS SAM stack using [infra/README.md](infra/README.md) and confirm the SNS subscription email.
  - Deploy Next.js to Vercel / AWS Amplify with `NEXT_PUBLIC_DEWGUARD_API_URL` set to your API Gateway `ApiEndpointUrl`.
- [ ] **Screenshots & Video Demo:** Capture desktop and mobile screenshots of `/`, `/dashboard`, `/crop-guard`, `/indoor-guard`, `/analytics`, and `/alerts`, plus record your demo within the event's time limit.
- [ ] **AI Coding Tool Disclosure:** Disclose AI coding assistants used during development per official hackathon rules.
- [ ] **Final Cost Safety:** Confirm AWS Budget alerts are active and tear down unused stacks (`sam delete`) once judging ends.

---

## 2. Recommended 3-Minute Demo Flow

1. **Problem & Landing (`/`):** Explain how moisture and temperature hazards affect both crops overnight and indoor living spaces, and highlight DewGuard's transparent approach.
2. **Overview Dashboard (`/dashboard`):** Show unified outdoor Open-Meteo metrics, Crop & Indoor risk cards, and the 24-hour temperature/dew-point/humidity chart.
3. **Crop Guard (`/crop-guard`):** Switch between plots (e.g., *East Ridge Orchard* vs. *Greenfield Plot A*), show live Open-Meteo forecast data, separate dew vs. frost gauges, crop-stage vulnerability, and the `2m air != leaf surface` limitation notice.
4. **Indoor Guard (`/indoor-guard`):** Compare a cold window below dew point against a room missing a surface probe, and test live recalculation using the interactive temperature/RH/surface tester.
5. **Analytics, Alerts & Settings (`/analytics`, `/alerts`, `/settings`):** Show persisted assessment history, deduplicated alerts with acknowledgement, and SNS email subscription controls.
6. **AWS Serverless Architecture (`infra/template.yaml`):** Briefly show API Gateway HTTP API, Python Lambda, DynamoDB tables, SNS, EventBridge, and least-privilege IAM configuration.
