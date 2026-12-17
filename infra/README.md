# DewGuard AWS Deployment Guide (Phase 8)

This folder contains the AWS Serverless Application Model (SAM) infrastructure for DewGuard:

- **API Gateway HTTP API v2** (`GET /health`, `GET /weather`, `POST /crop-risk`, `POST /indoor-risk`, `GET/POST /profiles`, `GET /profiles/{profile_id}`, `GET /risk-history/{profile_id}`, `GET /alerts/{profile_id}`)
- **Python 3.13 Lambda** (`backend.lambda_handler.lambda_handler`)
- **DynamoDB Tables** (`DewGuardProfiles-<env>`, `DewGuardRiskHistory-<env>` using `PAY_PER_REQUEST`, encryption at rest, and Point-In-Time Recovery)
- **Amazon SNS** (`DewGuardAlerts-<env>` with explicit opt-in email subscription)
- **Amazon EventBridge** (conservative `rate(6 hours)` rule, disabled by default until opted in)
- **CloudWatch Logs** (`14`-day log retention) & **AWS Budgets** (`$5/month` default ceiling)

---

## 1. Account Security Checklist (Before Deploying)

1. Enable **MFA** on the AWS root account and **do not use root credentials** for development.
2. Authenticate using an IAM Identity Center (SSO) session or a least-privilege IAM user (`aws configure sso` or `aws configure`).
3. **Never** put AWS access keys (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) in frontend code, `NEXT_PUBLIC_*` environment variables, or Git.
4. Set an `AlertEmail` parameter to activate the AWS Budget alert and SNS subscription confirmation.

---

## 2. Build & Deploy with AWS SAM

Ensure `aws` CLI and `sam` CLI are installed, then run from the `DewGuard` repository root:

```bash
# Validate template
sam validate --template-file infra/template.yaml

# Prepare Lambda dependencies into a build directory or use SAM build
pip install -r backend/requirements-lambda.txt -t .aws-sam/deps
sam build --template-file infra/template.yaml --use-container

# Deploy to ap-south-1 (Mumbai)
sam deploy --config-file infra/samconfig.toml \
  --parameter-overrides EnvironmentName=dev AlertEmail=you@example.com EnableScheduledChecks=false MonthlyBudgetUsd=5
```

> **Note on SNS opt-in:** After deploying with `AlertEmail`, AWS sends a confirmation email. Alerts are delivered only after you click **Confirm subscription** in that email.

---

## 3. Test Deployed Endpoints

Replace `<API_URL>` with the `ApiEndpointUrl` stack output:

```bash
# 1. Health check
curl -s "<API_URL>/health"

# 2. Live Open-Meteo weather check
curl -s "<API_URL>/weather?lat=26.8467&lon=80.9462&label=DemoFarm"

# 3. Create a farm profile
curl -s -X POST "<API_URL>/profiles" \
  -H "Content-Type: application/json" \
  -d '{
    "profile_id": "farm_001",
    "name": "Demo Farm",
    "location": {"latitude": 26.8467, "longitude": 80.9462},
    "crop": "wheat",
    "growth_stage": "vegetative",
    "farm_size_acres": 5
  }'

# 4. Evaluate Crop Guard risk using stored profile
curl -s -X POST "<API_URL>/crop-risk" \
  -H "Content-Type: application/json" \
  -d '{"profile_id": "farm_001"}'

# 5. Evaluate Indoor Guard risk
curl -s -X POST "<API_URL>/indoor-risk" \
  -H "Content-Type: application/json" \
  -d '{
    "profile_id": "home_001",
    "room_id": "bedroom_1",
    "room_type": "bedroom",
    "history": [{
      "timestamp": "2026-12-17T05:00:00+05:30",
      "temperature_c": 17.2,
      "relative_humidity": 74,
      "surface_temperature_c": 11.8,
      "source": "sensor_reading",
      "data_quality": "good"
    }]
  }'

# 6. Fetch risk history & alerts
curl -s "<API_URL>/risk-history/farm_001"
curl -s "<API_URL>/alerts/farm_001"
```

---

## 4. Inspect CloudWatch Logs & Clean Up

```bash
# Tail Lambda execution logs
sam logs -n DewGuardApiFunction --stack-name dewguard-dev --tail

# Delete all deployed AWS resources when finished
sam delete --stack-name dewguard-dev --region ap-south-1
```
