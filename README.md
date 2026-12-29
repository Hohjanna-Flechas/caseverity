# CaseVerity

**CaseVerity prepares credit applications for human review.** It brings intake validation, duplicate detection, and risk assessment into one workflow for credit operations analysts.

If a $6,000 education loan request arrives twice, an analyst could end up preparing two files for the same loan. CaseVerity opens a case on the first submission. A retry with the same application ID returns a conflict before a second assessment can run.

[Run locally](#run-locally) · [Try the demo](#try-the-demo) · [Explore the code](#explore-the-code) · [Run checks](#run-checks) · [Roadmap](#roadmap)

> **Prototype for synthetic data only.** The risk service returns a fixed example. The demo runs locally without an AI provider or API key. Never submit real applicant information.

## What works today

```mermaid
flowchart TD
    A["POST /applications"] --> B{"Passes schema validation?"}
    B -->|No| C["422 · Validation error"]
    B -->|Yes| D{"Known application ID?"}
    D -->|Yes| E["409 · Duplicate application"]
    D -->|No| F["Open case and run mock assessment"]
    F --> G["200 · Case ready for review"]
```

- **PostgreSQL stores the application and current case status.** The assessment is available only in the submission response.
- **The React dashboard shows the latest result.** Refreshing the page clears the card while the records remain in PostgreSQL. A queue of saved cases is still planned.
- **The workflow stops at `ready_for_review`.** The domain defines later transitions. Recording a human decision through the API or UI is still planned.

## Run locally

You'll need Git, Docker with Compose v2, Python 3.12, and [Node.js 24](.nvmrc) with npm. These commands use Bash or Zsh. Compose runs PostgreSQL 18. FastAPI and Vite run on your host.

### 1. Start PostgreSQL

```bash
git clone https://github.com/Hohjanna-Flechas/caseverity.git
cd caseverity
docker compose up -d postgres
docker compose exec postgres pg_isready -h 127.0.0.1 -U caseverity -d caseverity
```

Wait for `accepting connections`. If the database is starting, repeat the last command.

### 2. Configure the API

In the same terminal, run the following from the repository root.

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
```

For the default local [Compose configuration](compose.yaml), replace the placeholders in `backend/.env` with the line below. Keep this file out of Git.

```dotenv
DATABASE_URL=postgresql+psycopg://caseverity:caseverity_dev@localhost:5432/caseverity
```

From `backend/`, initialize the database. Importing the models registers both tables with SQLAlchemy. This command creates missing tables and leaves existing ones unchanged.

```bash
python - <<'PY'
from app.infrastructure.database.base import Base
from app.infrastructure.database.session import engine
import app.infrastructure.database.models

Base.metadata.create_all(bind=engine)
PY
```

Start the API and leave it running.

```bash
fastapi dev app/main.py
```

Open the [interactive API docs](http://127.0.0.1:8000/docs). The [health endpoint](http://127.0.0.1:8000/health) checks that the API responds. A successful submission also exercises the database connection.

### 3. Start the dashboard

Open a second terminal at the repository root. If you use nvm, run `nvm install` there to select the pinned version.

```bash
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [http://localhost:5173](http://localhost:5173). Use this exact origin for the current CORS configuration. The UI defaults to `http://127.0.0.1:8000`. Set `VITE_API_BASE_URL` if your API runs elsewhere.

## Try the demo

Click **Submit synthetic application** to send a **24-month, $6,000 education loan request**. Look for a case ID beginning with `CASE-APP-UI-`, a **medium** risk label, and **Ready for review**.

The API also returns `risk_score: 0.64` and `assessment_source: "mock"`. The fixed score makes the workflow easy to test. It has no predictive meaning.

Each click generates a fresh application ID. To test a retry, send the **same ID** twice directly to the API.

<details>
<summary>Reproduce a 200 response followed by a 409 conflict with curl</summary>

Run this block in a third terminal with Python 3.12 and curl. Each run generates one new ID and makes two sequential requests. It writes one synthetic application and one case to your local database.

```bash
application_id="APP-$(python3.12 -m uuid)"
payload=$(cat <<JSON
{
  "application_id": "$application_id",
  "applicant_id": "SYNTH-DEMO",
  "created_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "requested_amount": 6000,
  "credit_duration_months": 24,
  "credit_purpose": "education",
  "age": 32,
  "employment_status": "employed",
  "employment_duration": "3_years",
  "existing_credit_count": 1,
  "savings_status": "moderate",
  "installment_commitments": "low",
  "housing_status": "rent",
  "credit_history": "good",
  "guarantor_status": "none"
}
JSON
)

for attempt in 1 2
do
  curl -sS -w '\nHTTP %{http_code}\n' \
    -H 'Content-Type: application/json' \
    -d "$payload" http://127.0.0.1:8000/applications
done
```

The first response includes `review_case.status` set to `ready_for_review`. The second identifies the existing application in `detail`. To exercise validation, change `requested_amount` to `-500` and rerun the block. Both requests should return `422`.

</details>

When finished, stop FastAPI and Vite with Ctrl+C in their respective terminals. Run `docker compose stop postgres` from the repository root to stop the database and keep its data.

## Explore the code

Follow a single submission through the codebase.

| Where to look | Responsibility |
| --- | --- |
| [React dashboard](frontend/src/App.tsx) and [TypeScript client](frontend/src/api/applications.ts) | Build the synthetic request, submit it, and render the result or error. |
| [FastAPI route](backend/app/api/routes/applications.py) and [schemas](backend/app/api/schemas/applications.py) | Validate the HTTP payload and translate application outcomes into responses. |
| [SubmitApplication](backend/app/application/use_cases/submit_application.py) | Check for duplicates, coordinate persistence, and request an assessment. |
| [ReviewCase](backend/app/domain/review/models.py) | Enforce the allowed transitions between case states. |
| [RiskService](backend/app/domain/risk/services.py) and [mock implementation](backend/app/infrastructure/risk/mock.py) | Keep the assessment interface independent of the scoring implementation. |
| [Repository contracts](backend/app/application/repositories) and [storage implementations](backend/app/infrastructure/persistence) | Use PostgreSQL at runtime and in-memory repositories in isolated tests. |

The [architecture](docs/architecture.md) keeps review rules in the domain. A future model can supply an assessment through `RiskService` while final decisions stay with human reviewers. [ADR 001](docs/adr/001-separation-of-concerns-and-configuration.md) explains that design choice.

## Run checks

Run each block from the repository root after setup.

**Backend** · The [pytest suite](backend/tests) covers domain rules, submission logic, and API behavior, including duplicate IDs and invalid amounts. API tests use in-memory repositories. The application still reads `backend/.env` when imported.

```bash
cd backend
source .venv/bin/activate
python -m pytest -v
```

**Frontend** · Check lint rules, TypeScript, and the production build.

```bash
cd frontend
npm run lint
npm run build
```

### End-to-end testing

CaseVerity uses Playwright with TypeScript to validate critical user journeys across the full application stack.

The current E2E suite covers the successful submission of a synthetic credit application through the React dashboard, exercising the FastAPI backend and PostgreSQL persistence.

Playwright automatically starts the frontend and backend development servers when they are unavailable.

PostgreSQL must be running and initialized before executing the tests.

From the repository root, start the database.

```bash
docker compose up -d postgres
```

Install the Chromium browser on the first run.

```bash
cd frontend
npx playwright install chromium
```

Run the E2E suite from the frontend directory.

```bash
npx playwright test
```

Run tests with a visible browser.

```bash
npx playwright test --headed
```

Inspect the latest HTML report.

```bash
npx playwright show-report
```

### Testing strategy

| Layer | Tool | Responsibility |
| --- | --- | --- |
| Domain | pytest | Business rules, invariants, and state transitions |
| Application | pytest | Use cases and workflow orchestration |
| API | pytest | Request validation, response contracts, and error handling |
| End-to-end | Playwright | Critical user journeys across the frontend, API, and database |
| AI evaluation (planned) | Evaluation framework | Grounding, retrieval relevance, structured outputs, and instruction adherence |

## Roadmap

| Area | Next capability |
| --- | --- |
| Browser testing | Extend Playwright coverage to duplicate submissions, error recovery, loading states, and human review workflows. |displays the API's `409` error and lets the user try again. |
| Human review | Load saved cases, display their history, and let reviewers record a decision or request more information. |
| Reliability | Record state changes and assessment results, handle interrupted submissions, and test concurrent retries. |
| AI assistance | Use retrieval-augmented generation (RAG) to draft case summaries with policy citations. Evaluate retrieval relevance, support for each claim, and handling of missing evidence. |
| Machine learning | Train and evaluate a baseline model offline on the historical [South German Credit dataset](docs/data-source.md). Connect it through `RiskService` for experiments on synthetic cases. |
| Deployment | Make the full stack reproducible with Compose and monitor processing time, errors, and workflow completion. |

For the broader design, see the [business case](docs/business-case.md), [scope](docs/scope.md), [target workflow](docs/workflow.md), and [state machine](docs/state-machine.md).

## License

[MIT](LICENSE)
