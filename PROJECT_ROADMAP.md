# Project Roadmap — Virality Checker Platform

**SDLC Phase:** Phase 3 — Stabilization (Step 1 Complete; Awaiting Approval for Step 2)  
**Date:** 2026-12-10

---

## 1. SDLC Progression Overview

| SDLC Phase | Focus | Status |
|---|---|---|
| **Phase 1** | Baseline Assessment, Requirement Analysis & Git/GitHub Setup | **Completed** (`a59beae`) |
| **Phase 2** | System Analysis & Architecture Design | **Completed** (`ecddf89`) |
| **Phase 3** | Stabilization, Bug Fixes & Shared Workspace Refactor | **In Progress — Step 1 Complete** (`BUG-01`–`BUG-08` & API cleanup done; Step 2 `@virality/shared` + Prisma baseline deferred) |
| **Phase 4** | Full-Stack Feature Completion (Dashboard, Ideas, Trends, Startup, Product, Campaign Simulator, Migrations) | Planned |
| **Phase 5** | Authentication, Security Hardening & Redis Caching | Planned |
| **Phase 6** | ML Pipeline & FastAPI Service Integration (README Stages 2–5) | Planned |
| **Phase 7** | QA, Live Integration/E2E Testing, CI/CD & Deployment | Planned |

---

## 2. Detailed Milestone Plan

### Phase 2: System Analysis & Design (Completed — Awaiting Approval)
- Authored `SAD.md`, `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `ML_ARCHITECTURE.md`, `SYSTEM_DIAGRAMS.md`, and `TECHNICAL_DECISIONS.md`.
- Defined `@virality/shared` monorepo package strategy, explicit scoring/simulation provenance taxonomy, Prisma migration sequence, Auth/Security architecture, and staged ML pipeline.

### Milestone A (Phase 3): Codebase Stabilization & Shared Package
- **Step 1 (Done — `feature/phase-3-stabilization`):** Fixed `BUG-01`–`BUG-08`, aligned `AnalysisForm` validation and added optional `historicalEngagement` inputs, refactored `api.ts` `requestEnvelope()`, serialized `historicalEngagement` in backend responses, removed dead `descriptionOnly()`, and updated `SettingsPage` (`checkApiHealth()` diagnostic) + `frontend/README.md`.
- **Step 2 (Deferred — Awaiting Approval):**
  - Resolve OneDrive `ReparsePoint` tooling issue for reliable `vitest`, `eslint`, and `next build` (relocate/clone outside OneDrive or pin `node_modules` locally).
  - Extract shared types, constants, validation, and scoring into `@virality/shared` workspace package.
  - Back up PostgreSQL database (`pg_dump`) and create baseline Prisma migration (`prisma migrate diff` / `resolve`) + `prisma/seed.ts` (preserving legacy `userId = null` records safely).

### Milestone B (Phase 4): Full-Stack Completion of Existing UI Modules
- **Dashboard (`/`):** Add `GET /api/dashboard/summary` (or aggregate from `/api/analyses`) so KPIs, charts, and clickable recent analyses use real PostgreSQL data.
- **Content Ideas (`/ideas`):** Add `POST /api/ideas/generate`, optional saved-ideas persistence, and "Analyze this idea" handoff to `/analyze`.
- **Startup Analyzer (`/startup`):** Add `POST /api/startup/analyze` and history persistence.
- **Trends (`/trends`):** Move trend delivery behind `GET /api/trends` with explicit source/mock labeling, ready for authorized external trend APIs.
- **Product Predictor (`/products`) & Campaign Simulator (`/campaigns`):** Implement persistence, API endpoints, and statistical/simulation engines (`p10`/`p50`/`p90` bounded ranges).

### Milestone C (Phase 5): Security, Authentication & Caching
- Implement `User` model + authentication (signup/login/session or JWT) and enforce `userId` scoping across all user-owned endpoints.
- Add `@fastify/helmet`, strict `CORS_ORIGINS` validation in production, and `trustProxy` configuration.
- Add Redis to `docker-compose.yml` and wire Redis-backed `@fastify/rate-limit` + trend/dashboard caching.

### Milestone D (Phase 6): ML Pipeline & FastAPI Service (README Stages 2–5)
- **Stage 2:** Define training dataset schema, collection pipeline, and data provenance docs.
- **Stage 3:** Build training pipeline (Sentence Transformer embeddings + XGBoost, time-based validation split).
- **Stage 4:** Run offline evaluation (MAE, RMSE, Precision, Recall, F1, calibration).
- **Stage 5:** Stand up Python FastAPI `ml-service/` (`POST /predict`, `POST /analyze-text`, `GET /health`) and integrate into Fastify `AnalysisService` with automatic fallback to heuristics (`modelVersion` / `isPrototype` metadata).

### Milestone E (Phase 7): Verification, CI/CD & Deployment
- Add live PostgreSQL integration test suite (running against Docker Postgres in CI).
- Add frontend component tests and Playwright E2E tests covering core user flows.
- Add Dockerfiles for `frontend`, `backend`, and `ml-service`, plus GitHub Actions CI (`typecheck`, `lint`, `test`, `build`).
