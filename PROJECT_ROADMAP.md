# Project Roadmap — Virality Checker Platform

**SDLC Phase:** Phase 1 — Baseline Assessment and Requirement Analysis  
**Date:** 2026-12-09

---

## 1. SDLC Progression Overview

| SDLC Phase | Focus | Status |
|---|---|---|
| **Phase 1** | Baseline Assessment, Requirement Analysis & Git/GitHub Setup | **Current Phase** (Audit, 7 baseline docs, CHANGELOG & Git setup complete) |
| **Phase 2** | System Analysis & Architecture Design | **Next** (Awaiting approval) |
| **Phase 3** | Stabilization, Bug Fixes & Shared Workspace Refactor | Planned |
| **Phase 4** | Full-Stack Feature Completion (Dashboard, Ideas, Trends, Startup, DB Migrations) | Planned |
| **Phase 5** | Authentication, Security Hardening & Redis Caching | Planned |
| **Phase 6** | ML Pipeline & FastAPI Service Integration (README Stages 2–5) | Planned |
| **Phase 7** | QA, Live Integration/E2E Testing, CI/CD & Deployment | Planned |

---

## 2. Detailed Milestone Plan

### Phase 2: System Analysis & Design (Immediate Next Step)
- Finalize monorepo package layout (`packages/shared` for types, validation, and heuristic scoring).
- Design OpenAPI / TypeBox contracts for Dashboard Summary, Ideas, Trends, Startup Analyzer, and Auth.
- Design Prisma schema extensions (`User`, `ContentIdea`, `StartupAnalysis`, `TrendTopic`, `userId` FK) and initial baseline Prisma migration strategy.
- Define UI/chart bug-fix specifications (`ScoreRing`, `ScoreBar`, `ScoreDistributionChart`, `AnalysisForm`, `AnalysisResults`, `TrendsPage`).
- Define Auth & ML fallback architecture diagrams.

### Milestone A (Phase 3): Codebase Stabilization & Shared Package
- Initialize Git repository with proper root `.gitignore`; resolve OneDrive `ReparsePoint` tooling issue for reliable `vitest`, `eslint`, and `next build`.
- Fix all verified UI & validation defects (`BUG-01` through `BUG-08`).
- Extract `frontend/src/lib/scoring.ts` and `frontend/src/types/index.ts` into a clean shared module/package.
- Wire `historicalEngagement` into `AnalysisForm.tsx`, `analysis.mapper.ts`, and `AnalysisResultSchema`; wire `onRegenerate` in `AnalysisResults.tsx`.
- Generate baseline Prisma migrations (`prisma migrate dev --name init`) and add `prisma/seed.ts`.
- Update `frontend/README.md` and `SettingsPage` (using `checkApiHealth()`) to reflect actual system status.

### Milestone B (Phase 4): Full-Stack Completion of Existing UI Modules
- **Dashboard (`/`):** Add `GET /api/dashboard/summary` (or aggregate from `/api/analyses`) so KPIs, charts, and clickable recent analyses use real PostgreSQL data.
- **Content Ideas (`/ideas`):** Add `POST /api/ideas/generate`, optional saved-ideas persistence, and "Analyze this idea" handoff to `/analyze`.
- **Startup Analyzer (`/startup`):** Add `POST /api/startup/analyze` and history persistence.
- **Trends (`/trends`):** Move trend delivery behind `GET /api/trends` with explicit source/mock labeling, ready for authorized external trend APIs.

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
