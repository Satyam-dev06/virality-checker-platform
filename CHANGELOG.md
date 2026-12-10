# Changelog

All notable milestones and SDLC checkpoints for **Virality Checker Platform** will be documented in this file.

## [0.3.0-phase3-step1] — 2026-12-10

### Phase 3 Stabilization Step 1: Existing Application Fixes (`feature/phase-3-stabilization`)
- **Fixed Frontend Bugs (`BUG-01`–`BUG-08`):**
  - `ScoreDistributionChart.tsx`: Removed dead refs/effect and fixed `useRef` truthiness bug on progress bar widths.
  - `ScoreRing.tsx`: Replaced Tailwind class fragments in SVG `<stop stopColor>` with valid hex colors, used `useId()` gradient IDs, resolved text color conflict, and fixed animation `useEffect` refs/cleanup.
  - `ScoreBar.tsx` & `startup/page.tsx`: Fixed invalid dynamic gradient class replacement (`bg-gradient-to-r` + Tailwind gradient classes).
  - `trends/page.tsx` & `demo-data.ts`: Moved `loadTrends()` out of `useState` into `useEffect`, removed unused helpers, and aligned `'Education'` → `'Educational'`.
  - `AnalysisResults.tsx`: Rendered `PrototypeBadge`, wired `onRegenerate` to a "Re-run Analysis" button, and displayed provided `historicalEngagement` metrics.
  - `AnalysisForm.tsx` & `analyze/page.tsx`: Aligned validation bounds with backend (`title` 4–200, `description` 15–5000) and added optional collapsible `historicalEngagement` inputs (`views`, `likes`, `comments`, `shares`).
  - `page.tsx` (Dashboard) & `PlatformBreakdownChart.tsx`: Removed misleading `cursor-pointer` on static demo items, added a clear Demo Dashboard Preview banner linking to `/history`, and improved `'x'` bar contrast (`#94a3b8`).
  - `demo-data.ts` & `ideas/page.tsx`: Fixed broken single-quoted CTA template placeholders and removed unused imports.
- **API & Backend Cleanup:**
  - Refactored `analyzeContent()` in `frontend/src/lib/api.ts` to reuse `requestEnvelope()`.
  - Serialized stored `historicalEngagement` in `AnalysisResultSchema`, `persistedToApiAnalysis()`, `AnalysisService`, and `frontend/src/types/index.ts`.
  - Removed unused `descriptionOnly()` helper in `frontend/src/lib/scoring.ts`.
  - Updated `SettingsPage` (`checkApiHealth()` diagnostic indicator and accurate DB/ML status) and `frontend/README.md`.
- **Tests & Known Issues:**
  - Added `historicalEngagement` round-trip assertions in `backend/tests/api.test.ts` and `backend/tests/persistence.test.ts`, plus `frontend/src/lib/stabilization.test.ts`.
  - Backend `typecheck`, `build`, and `53/53` single-fork Vitest tests pass (mocked `FakeDb`/`disablePersistence`); frontend `tsc --noEmit` passes. Frontend `vitest`, `next lint`, and `next build` stalled on OneDrive `ReparsePoint` hydration (`frontend/node_modules`).
- **Deferred:** `@virality/shared` extraction, Prisma baseline migration (with pre-migration DB backup), Auth/ownership, Dashboard/Ideas/Trends/Startup backend modules, Redis, ML service.

## [0.2.0-phase2] — 2026-12-09

### Phase 2: System Analysis & Design (`feature/phase-2-system-design`)
- **Added** comprehensive architecture and design documentation:
  - `SAD.md` — System Architecture Document covering all 8 planned modules, scoring/simulation paradigm taxonomy, `@virality/shared` workspace strategy, security, and error handling.
  - `DATABASE_DESIGN.md` — PostgreSQL/Prisma ERD, table/column specs, indexing, retention, and zero-drift migration sequence.
  - `API_SPECIFICATION.md` — Full REST API inventory (preserving Phase 3–4 endpoints, adding Auth, Dashboard Summary, Product Predictor, Ideas, Trends, Startup, Campaign Simulator, and `/api/v1` versioning).
  - `ML_ARCHITECTURE.md` — Stage 2–5 ML pipeline design (FastAPI, Pandas/NumPy, scikit-learn, XGBoost, Hugging Face `sentence-transformers`), drift monitoring, and heuristic fallback.
  - `SYSTEM_DIAGRAMS.md` — 7 Mermaid diagrams (System Architecture, Frontend/Backend Communication, Analysis Lifecycle, Auth Flow, Database ERD, ML Pipeline, Campaign Simulation).
  - `TECHNICAL_DECISIONS.md` — Architecture Decision Records (`ADR-001` through `ADR-009`).
- **Updated** `PROJECT_ROADMAP.md` and `CHANGELOG.md` for Phase 2 checkpoint.

## [0.1.0-phase1] — 2026-12-09

### Phase 1: Baseline Assessment, Requirement Analysis & Version Control Setup
- **Audited** existing `frontend/` (Next.js 15 / React 19) and `backend/` (Fastify 5 / Prisma / PostgreSQL) baseline implementations.
- **Verified** backend TypeScript check, production build, and 53/53 backend Vitest unit/route tests (mocked `FakeDb` / `disablePersistence`), plus frontend `tsc --noEmit`; documented OneDrive `ReparsePoint` tooling stalls for frontend `vitest`, `next lint`, and `next build`.
- **Added** SDLC Phase 1 baseline documentation:
  - `CODEBASE_AUDIT.md`
  - `PROJECT_OVERVIEW.md`
  - `EXISTING_FEATURES.md`
  - `MISSING_FEATURES.md`
  - `TECHNICAL_DEBT.md`
  - `INITIAL_REQUIREMENTS.md`
  - `PROJECT_ROADMAP.md`
- **Initialized** Git version control with root `.gitignore`, `main` and `develop` branch workflow, and Phase 1 checkpoint.
