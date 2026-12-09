# Missing Features — Virality Checker Platform

**SDLC Phase:** Phase 1 — Baseline Assessment and Requirement Analysis  
**Date:** 2026-12-09

---

## 1. Functional Gaps in Existing Modules

### 1.1 Dashboard Real-Data Integration (`/`)
- **Missing:** Integration with `GET /api/analyses` (or a dedicated `GET /api/dashboard/summary` aggregation endpoint).
- Currently, total analyses, average score, high/medium/low distribution, platform breakdown, and recent analyses are hardcoded constants in `frontend/src/app/page.tsx`.
- Clicking a recent analysis card on the Dashboard does not navigate to or open the analysis detail view.

### 1.2 Content Analyzer Completeness (`/analyze`)
- **Missing Historical Engagement Form Inputs:** Although `ScoringInput`, `AnalyzeBodySchema`, `AnalysisService`, and `schema.prisma` accept `historicalEngagement` (`views`, `likes`, `comments`, `shares`), `AnalysisForm.tsx` provides no UI inputs for them.
- **Missing Historical Engagement API Mapping:** `persistedToApiAnalysis()` (`analysis.mapper.ts`) and `AnalysisResultSchema` omit the stored `historicalViews`/`Likes`/`Comments`/`Shares` fields on `GET` responses.
- **Unwired Re-analyze / Regenerate Action:** `AnalyzePage` passes `onRegenerate={handleRegenerate}` to `AnalysisResults`, but `AnalysisResults` never renders a button to invoke it.
- **Edit / Re-run or Export:** No ability to edit a previously analyzed draft from History, re-run analysis, or export results (JSON/CSV/Markdown).

### 1.3 Content Idea Generator Backend & Persistence (`/ideas`)
- **Missing:** Backend endpoint (e.g. `POST /api/ideas/generate`), persistence (`ContentIdea` table in Prisma, even though `SettingsPage` claims *"Analysis history, user data, and content ideas are stored here"*), saved ideas history, and integration with LLM/AI or trend signals.
- **Missing Actionability:** No "Send to Content Analyzer" button to evaluate a generated idea directly in `/analyze`.

### 1.4 Trend Intelligence Backend & Data Sources (`/trends`)
- **Missing:** Backend endpoint (e.g. `GET /api/trends`), database/cache storage, and integration with authorized external trend APIs (YouTube Data API, Google Trends, Reddit, etc.).
- Currently uses a fixed-seed (`42`) static generator in `demo-data.ts`.

### 1.5 Startup Idea Analyzer Backend & Persistence (`/startup`)
- **Missing:** Backend endpoint (e.g. `POST /api/startup/analyze`), Prisma persistence (`StartupAnalysis` table), and history listing/deletion for startup evaluations.

### 1.6 Settings & Live System Diagnostics (`/settings`)
- **Missing:** Live backend health indicator (`checkApiHealth()` exists in `frontend/src/lib/api.ts` but is **never called anywhere in the UI**), user preferences, and scoring weight/configuration inspection.

---

## 2. Missing Platform Capabilities (Cross-Cutting)

### 2.1 Authentication, Authorization & Multi-Tenancy
- **Missing:** User registration, login, session/JWT handling, password/OAuth flows, and `User` model in `schema.prisma`.
- Currently, all endpoints (`POST /api/analyze`, `GET /api/analyses`, `DELETE /api/analyses/:id`) are completely unauthenticated and share a single global history pool (`userId` is always `null`).
- Anyone with API access can list or delete any analysis record.

### 2.2 ML Service (Python / FastAPI)
- As outlined in `frontend/README.md` (Stages 2–5), **none** of the following exist in the repository:
  - Dataset schema, collection pipeline, or provenance documentation.
  - Feature engineering / Sentence Transformer embeddings / XGBoost training & evaluation scripts (MAE, RMSE, Precision/Recall/F1, calibration).
  - FastAPI service (`POST /predict`, `POST /analyze-text`, `GET /health`) and Node-to-ML HTTP client with circuit-breaker/fallback to heuristics.

### 2.3 Caching Layer (Redis)
- `REDIS_URL` is referenced in `frontend/.env.example`, `frontend/.env.local`, and `frontend/README.md`, but Redis is **not** in `docker-compose.yml`, `backend/package.json`, or `backend/src/`.
- Missing caching for trend lookups, repeated analyses, and distributed rate limiting (currently `@fastify/rate-limit` is in-memory per process).

### 2.4 Database Migrations & Seeding
- `backend/prisma/` lacks versioned `migrations/` SQL files and a seed script (`prisma/seed.ts`).

### 2.5 DevOps, CI/CD & Production Deployment
- Missing:
  - Root workspace manager / monorepo configuration (`package.json` workspaces or shared `packages/shared` package).
  - Dockerfiles for `frontend/` and `backend/`, and production `docker-compose` / orchestration config.
  - CI pipeline (GitHub Actions or equivalent) running typecheck, lint, unit/integration tests, and builds.
  - Live PostgreSQL integration test suite (current tests only run against `FakeDb`).
  - End-to-end (E2E) browser tests (e.g., Playwright).
  - Security headers (`@fastify/helmet`), API documentation (OpenAPI/Swagger), and metrics/monitoring.
