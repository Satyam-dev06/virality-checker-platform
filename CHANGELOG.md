# Changelog

All notable milestones and SDLC checkpoints for **Virality Checker Platform** will be documented in this file.

## [0.3.0-phase3-step2b] — 2026-12-11

### Phase 3 Stabilization Step 2B: Full Migration to `@virality/shared` (`feature/phase-3-stabilization`)
- **Removed Backend-to-Frontend Source Coupling:**
  - Deleted cross-directory re-export bridge `backend/src/shared/scoring.ts`.
  - Updated `backend/src/services/analysis.service.ts`, `backend/src/schemas/analysis.schema.ts`, and `backend/src/services/analysis-persistence.service.ts` to consume shared scoring functions, domain types, constants, and validation limits from `@virality/shared` (`packages/shared`) while preserving TypeBox runtime validation, exact error messages, and safe `BigInt`-to-`number` persistence and JSON serialization.
  - Updated `backend/tsconfig.json` (`"rootDir": "."`), `backend/tsconfig.build.json` (`"rootDir": "src"`), and `backend/package.json` (`main` / `start` -> `dist/server.js`) so production builds emit `backend/dist/server.js` cleanly without `dist/frontend/` or `dist/backend/src/`.
- **Completed Frontend Cutover & Duplicate Removal:**
  - Updated `frontend/src/types/index.ts` to re-export shared domain types and constants from `@virality/shared` while preserving frontend-only UI/demo types (`ContentAnalysisInput`, `ContentIdea`, `TrendTopic`, `StartupAnalysis`, `AnalysisSummary`).
  - Updated `frontend/src/lib/analyze-input.ts`, `frontend/src/components/analyze/AnalysisForm.tsx`, and `frontend/src/lib/stabilization.test.ts` to import shared bounds, validation, and `parseOptionalInt` from `@virality/shared`.
  - Deleted duplicated `frontend/src/lib/scoring.ts` and `frontend/src/lib/scoring.test.ts` after verifying parity against `packages/shared/tests/scoring.test.ts`.
- **Verification:**
  - `npm run build:shared`, `npm run typecheck`, `npm run lint`, and `npm run build` passed across `@virality/shared`, `backend`, and `frontend` (`10/10` static pages; `backend/dist/server.js` verified cleanly).
  - `npm run test` passed `109/109`: `@virality/shared` `34/34`, `frontend` `47` -> `13/13` (after moving 34 scoring tests into `@virality/shared`), and `backend` `62/62` (`persistence.test.ts`: 35, `api.test.ts`: 27 using mocked `FakeDb` / `disablePersistence`; live PostgreSQL integration remains unverified).
- **Clean-Install Prisma & Docs Follow-up:**
  - Wired `npm run prisma:generate` ahead of backend commands in root `package.json` (`typecheck:backend`, `build:backend`, `test:backend`, `dev:backend`) so clean `npm ci` installs under npm 11 succeed without manual script approval, and synchronized root setup instructions in `frontend/README.md` plus `TECHNICAL_DEBT.md`.

## [0.3.0-phase3-step2a] — 2026-12-10

### Phase 3 Stabilization Step 2A: Database Compatibility & Migration Preparation (`feature/phase-3-stabilization`, `aee6b90`)
- **Historical Engagement Widened (`INTEGER` -> `BIGINT`):**
  - Updated `historicalViews`, `historicalLikes`, `historicalComments`, and `historicalShares` in `backend/prisma/schema.prisma` from `Int?` (`INT4` max `2,147,483,647`) to `BigInt?` (`POSTGRESQL BIGINT` / `INT8`) to align storage with the `0–1,000,000,000,000` (`1e12`) validation ceiling while keeping `creatorFollowerCount` (`Int?`, max `2,000,000,000`) within `INT4`.
  - Updated `DATABASE_DESIGN.md` to document `BIGINT` / `BigInt?` column types, JS `number` public API serialization, and the `0–1,000,000,000,000` input limit.
- **Persistence Guards & Validation Parity:**
  - Added `toSafeInt`, `toStoredBigInt`, and `fromStoredBigInt` in `backend/src/services/analysis-persistence.service.ts` to enforce `[0, 1_000_000_000_000]` on writes and reject any stored `bigint` outside `[0, Number.MAX_SAFE_INTEGER]` with `PersistenceError('DATABASE_ERROR')` (HTTP `503`), preventing raw `bigint` leakage into JSON responses.
  - Exported shared bounds (`MAX_HISTORICAL_ENGAGEMENT_METRIC`, `MAX_CREATOR_FOLLOWER_COUNT`) in `backend/src/schemas/analysis.schema.ts` and enforced max bounds in `frontend/src/lib/analyze-input.ts`.
  - Updated `backend/tests/helpers/fake-db.ts` with `toFakePgInt4` (`creatorFollowerCount`) and `toFakePgBigInt` (native `bigint | null` storage on `historical_*` columns).
- **Baseline & Non-Destructive Widening Migrations:**
  - Added `backend/prisma/migrations/migration_lock.toml` (`postgresql`), `0001_baseline_analyses/migration.sql` (matching the initial `INTEGER` table schema for fresh DBs or `prisma migrate resolve --applied` baselines), and `0002_widen_historical_engagement_bigint/migration.sql` (`ALTER TABLE "analyses" ALTER COLUMN ... SET DATA TYPE BIGINT` preserving existing rows).
- **Verification & Limitations:**
  - Verified Prisma Client `6.19.3` generation, offline `prisma validate` (dummy `DATABASE_URL`), `tsc` typecheck/build, `next lint`, and Vitest (`47/47` frontend, `62/62` backend with boundary, `BigInt`, and `DATABASE_ERROR` / `503` tests using mocked `FakeDb`).
  - No live PostgreSQL connection, migration execution (`prisma migrate deploy`), or real-database integration test was performed.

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
- **Code Review Follow-up Fixes (`feature/phase-3-stabilization`):**
  - Extracted `parseOptionalInt()`, `validateAnalyzeForm()`, `buildHistoricalEngagement()`, and `buildAnalyzePayload()` into `frontend/src/lib/analyze-input.ts` and updated `frontend/src/app/analyze/page.tsx` and `AnalysisForm.tsx` to share `Number()` + `Number.isSafeInteger()` validation/parsing, preserving accepted scientific notation (e.g., `1e3` -> `1000`) and rejecting invalid decimals/negatives/non-numeric strings.
  - Updated `frontend/src/components/analyze/AnalysisResults.tsx` to render the Prototype Estimate notice conditionally only when `result.isPrototype` is `true`, while keeping the "Re-run Analysis" button available whenever `onRegenerate` is provided.
  - Added regression tests in `frontend/src/lib/stabilization.test.ts` covering normal integers, scientific notation (`1e3`), invalid decimal/negative/non-numeric inputs, empty optional inputs, and `creatorFollowerCount` + `historicalEngagement` serialization.
- **Tests & Known Issues:**
  - Added `historicalEngagement` round-trip assertions in `backend/tests/api.test.ts` and `backend/tests/persistence.test.ts`, plus `frontend/src/lib/stabilization.test.ts` (including numeric parsing, scientific notation, invalid input rejection, and payload serialization regression cases).
  - Verified in clean non-OneDrive testing clone (`C:\dev\virality-checker-platform`):
    - **Frontend:** Vitest `46/46` passed (`scoring.test.ts`: 34, `stabilization.test.ts`: 12); `next lint` passed with no ESLint warnings or errors; `next build` succeeded (`10/10` static pages generated).
    - **Backend:** Prisma Client `6.19.3` generated; `tsc --noEmit` typecheck passed; `tsc -p tsconfig.build.json` production build passed; single-fork Vitest passed `53/53` (`persistence.test.ts`: 31, `api.test.ts`: 22) using mocked `FakeDb` / `disablePersistence`.
  - **Limitations:** Live PostgreSQL integration tests remain **unverified** (backend suite uses mocked persistence); OneDrive `ReparsePoint` hydration still stalls `frontend` `vitest`/`next lint`/`next build` inside the OneDrive path; `frontend/package-lock.json` was adjusted in the testing clone for npm 11 optional `@emnapi` entries (excluded from the Phase 3 implementation commit).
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
