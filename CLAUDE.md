# CaseVerity

CaseVerity is an AI-assisted decision review platform.

Current project stage: Hito 1 - full-stack software foundation.

The system currently focuses on synthetic credit review workflows. AI and ML capabilities will be introduced incrementally after the core software system is complete.

## Core Principle

Software system first, AI-powered second, ML-enabled third.

AI and ML are components of CaseVerity, not the system itself.

## Architecture

Backend architecture:

API -> Application -> Domain

Infrastructure implements contracts required by inner layers.

Main backend boundaries:

- `backend/app/domain/`: business entities, state, invariants, and domain rules.
- `backend/app/application/`: use cases, workflows, and repository contracts.
- `backend/app/infrastructure/`: PostgreSQL, ML, external providers, and configuration.
- `backend/app/api/`: FastAPI routes, HTTP schemas, and dependency wiring.

Frontend:

- `frontend/`: React + Vite + TypeScript.
- The frontend communicates only through the CaseVerity API.
- Business rules must not be duplicated in the frontend.

## Dependency Rules

IMPORTANT:

- Domain code must not depend on FastAPI, SQLAlchemy, React, Docker, ML frameworks, LLM providers, or external datasets.
- Application code may depend on domain contracts.
- Infrastructure may implement application or domain contracts.
- API code translates HTTP concerns into application use cases.
- Business logic must not live inside FastAPI routes.
- UI components must not directly mutate business state.
- Prefer composition over inheritance.
- Introduce abstractions only when they protect a real point of change.

## Domain Ownership

Use OOP when modeling:

- identity,
- state,
- behavior,
- domain contracts,
- replaceable implementations.

Use simple functions for stateless transformations when a class provides no meaningful benefit.

Functions must belong to a clear domain or infrastructure concern.

Do not create global catch-all directories such as:

- `utils/`
- `helpers/`
- `misc/`

unless a genuinely cross-cutting responsibility is demonstrated.

## Review Case State Machine

`ReviewCase` owns its lifecycle.

Current states:

RECEIVED  
-> VALIDATED  
-> ASSESSING  
-> READY_FOR_REVIEW  
-> APPROVED / REJECTED / MORE_INFORMATION_REQUIRED

Additional rules:

- APPROVED and REJECTED are terminal.
- MORE_INFORMATION_REQUIRED may return to VALIDATED.
- Invalid transitions must raise a domain error.
- AI and ML components must never independently create a final lending decision.

## Persistence

Repository contracts live in the application layer.

Current implementations include:

- in-memory repositories for isolated tests,
- PostgreSQL repositories for runtime persistence.

SQLAlchemy models are persistence representations, not domain models.

Do not leak ORM objects into the domain.

PostgreSQL runs locally through Docker Compose.

## Configuration

Configuration provides parameters. Code owns behavior.

- Human-readable runtime configuration may use YAML when justified.
- Secrets belong in environment variables.
- Never commit `.env`.
- `.env.example` may contain variable names and safe example placeholders.

## Testing Strategy

Quality is divided into separate layers.

### pytest

Use pytest for:

- domain behavior,
- application and use-case behavior,
- API integration,
- repositories,
- infrastructure,
- ML components and adapters.

API tests should override runtime PostgreSQL dependencies with in-memory repositories unless the test specifically targets database integration.

### Playwright

Playwright will test end-to-end user flows through the React UI.

Do not duplicate every backend unit test in Playwright.

### AI Evaluations

Future LLM, RAG, and agent behavior will use dedicated AI evaluations for:

- structured output validity,
- grounding,
- hallucination behavior,
- tool selection,
- retrieval relevance,
- instruction adherence,
- human-review enforcement.

## Current Development Commands

From the repository root:

Start PostgreSQL:

`docker compose up -d`

Check PostgreSQL:

`docker compose ps`

Backend setup:

`cd backend`

`source .venv/bin/activate`

Run backend:

`fastapi dev app/main.py`

Run all backend tests:

`python -m pytest -v`

Run a specific test:

`python -m pytest <test-path> -v`

## Development Workflow

Before modifying code:

1. Read the relevant files.
2. Explain the current behavior and architectural boundary.
3. Propose a concise implementation plan.
4. Do not modify architecture unless the reason is explicitly stated.
5. Make the smallest coherent change.
6. Run targeted tests.
7. Run the full relevant test suite before considering the task complete.
8. Review the diff for unintended changes.

When debugging:

- Find the root cause.
- Do not patch around symptoms.
- Preserve existing architectural boundaries unless there is evidence they need to change.

## Git Rules

- Never force-push to `main`.
- Never commit `.env`, credentials, API keys, secrets, or generated local data.
- Do not commit or push unless explicitly requested.
- Prefer conventional commit prefixes:
  - `feat:`
  - `fix:`
  - `test:`
  - `docs:`
  - `refactor:`
  - `chore:`

## AI Coding Agent Rules

Claude Code is a development assistant, not the architectural authority.

Before implementing a feature:

- inspect the existing architecture,
- reuse existing contracts when appropriate,
- avoid scenario-specific layers,
- explain any proposed new abstraction,
- identify which tests should protect the change.

Do not introduce a library, framework, service, pattern, or architectural layer only because it is popular.

Every technology must solve a concrete CaseVerity problem.

## Safety and Product Boundary

CaseVerity currently uses synthetic applicant records and publicly licensed datasets.

Do not introduce real applicant PII or private client datasets.

The system may prepare assessments and recommendations, but final credit approval or rejection remains a human action.
