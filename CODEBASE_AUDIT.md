# Codebase Audit — Virality Checker Platform

**SDLC Phase:** Phase 1 — Baseline Assessment and Requirement Analysis  
**Audit Date:** 2026-12-09  
**Audit Scope:** Full repository (`frontend/`, `backend/`, `backend/prisma/`), configuration, tests, typechecks, linting, and production builds.  
**Constraint:** Read-only assessment; no source code, dependencies, or database schema files were modified.

---

## 1. Executive Summary

The **Virality Checker Platform** is a TypeScript full-stack prototype currently spanning two applications (`frontend/` on Next.js 15 / React 19 and `backend/` on Fastify 5 / Prisma / PostgreSQL). Based on source comments and `frontend/README.md`, development has progressed through **Phase 4** for the core **Content Virality Analyzer** and **Analysis History** vertical slice:

- **Live end-to-end slice:** `AnalyzePage` (`/analyze`) submits to `POST /api/analyze`, runs the shared heuristic scoring engine (`frontend/src/lib/scoring.ts`), persists to PostgreSQL via Prisma (`analyses` table), and `HistoryPage` (`/history`) reads/filters/paginates/deletes records via `GET /api/analyses`, `GET /api/analyses/:id`, and `DELETE /api/analyses/:id`.
- **Client-only / mock slices:** `DashboardPage` (`/`), `IdeasPage` (`/ideas`), `TrendsPage` (`/trends`), `StartupPage` (`/startup`), and `SettingsPage` (`/settings`) do **not** call any backend API and rely on hardcoded demo arrays or `frontend/src/lib/demo-data.ts`.
- **Unbuilt planned services:** The Python/FastAPI **ML Service** (`ML_SERVICE_URL`), **Redis** caching (`REDIS_URL`), **Authentication / User ownership**, and **Production CI/CD / deployment** do not exist in the repository yet.

---

## 2. Repository Structure

Root directory (`c:\Users\satya\OneDrive\Desktop\Virality Checker Platform\`):
- **No Git repository initialized** (`git status` exited with code 1: `not a git repository`).
- Two top-level subprojects:
  - `backend/` — Fastify 5 REST API, Prisma ORM schema, Docker Compose for local PostgreSQL, Vitest tests.
  - `frontend/` — Next.js 15 App Router UI, Recharts visualizations, shared heuristic scoring engine, Vitest unit tests.

### Verified File Inventory (excluding `node_modules/`, `dist/`, `.next/`)

#### Backend (`backend/`)
- Config & Build: `.env`, `.env.example`, `.gitignore`, `docker-compose.yml`, `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`
- Database: `prisma/schema.prisma` *(Note: no `prisma/migrations/` directory exists)*
- Entry & App Wiring: `src/server.ts`, `src/app.ts`, `src/config.ts`, `src/db/prisma.ts`
- Routes: `src/routes/health.ts`, `src/routes/analysis.ts`, `src/routes/history.ts`
- Schemas: `src/schemas/analysis.schema.ts`
- Services & Shared Bridge: `src/services/analysis.service.ts`, `src/services/analysis-persistence.service.ts`, `src/services/analysis.mapper.ts`, `src/shared/scoring.ts`
- Tests: `tests/setup.ts`, `tests/helpers/fake-db.ts`, `tests/api.test.ts`, `tests/persistence.test.ts`

#### Frontend (`frontend/`)
- Config & Docs: `.env.local`, `.env.example`, `.eslintrc.json`, `next-env.d.ts`, `next.config.js`, `package.json`, `package-lock.json`, `postcss.config.js`, `README.md`, `tailwind.config.js`, `tsconfig.json`, `vitest.config.ts`
- App Router Pages:
  - `src/app/layout.tsx`, `src/app/globals.css`
  - `src/app/page.tsx` (Dashboard)
  - `src/app/analyze/page.tsx` (Content Virality Analyzer)
  - `src/app/history/page.tsx` (Analysis History)
  - `src/app/ideas/page.tsx` (Content Idea Generator)
  - `src/app/trends/page.tsx` (Trend Intelligence)
  - `src/app/startup/page.tsx` (Startup Idea Analyzer)
  - `src/app/settings/page.tsx` (Settings)
- Components:
  - `src/components/layout/Sidebar.tsx`, `src/components/layout/Header.tsx`
  - `src/components/analyze/AnalysisForm.tsx`, `src/components/analyze/AnalysisResults.tsx`
  - `src/components/history/AnalysisList.tsx`
  - `src/components/dashboard/PlatformBreakdownChart.tsx`, `src/components/dashboard/ScoreDistributionChart.tsx`
  - `src/components/shared/PrototypeBadge.tsx`
  - `src/components/ui/ScoreBar.tsx`, `src/components/ui/ScoreRing.tsx`, `src/components/ui/StatCard.tsx`
- Libraries & Types:
  - `src/types/index.ts`
  - `src/lib/api.ts`, `src/lib/scoring.ts`, `src/lib/scoring.test.ts`, `src/lib/demo-data.ts`, `src/lib/utils.ts`

---

## 3. Architecture & Data Flow Verification

### Backend Architecture (`backend/src/`)
- **Framework:** Fastify `^5.2.1` with `@fastify/cors` `^11.0.1`, `@fastify/rate-limit` `^10.2.2`, `@sinclair/typebox` `^0.34.33`, `@prisma/client` `^6.19.3`.
- **Startup & Config (`src/config.ts`, `src/server.ts`):**
  - Fails fast if `DATABASE_URL` is missing or invalid (`postgres://` / `postgresql://`).
  - Reads `HOST` (`0.0.0.0`), `PORT` (`4000`), `NODE_ENV` (`development`), `API_VERSION` (`1.0.0`), `CORS_ORIGINS` (defaults to `http://localhost:3000,http://127.0.0.1:3000`), `RATE_LIMIT_MAX` (`100`), `RATE_LIMIT_WINDOW_MS` (`60000`), `BODY_LIMIT_BYTES` (`65536`), `LOG_LEVEL` (`info`).
  - Graceful shutdown on `SIGINT`/`SIGTERM` closes Fastify (`onClose` hook disconnects Prisma singleton).
- **Error Handling & Security (`src/app.ts`):**
  - Redacts `authorization`, `cookie`, and `x-api-key` headers in Pino logs.
  - Consistent `{ success: false, error: { code, message, details? }, meta: { apiVersion } }` error envelope for validation errors (`400`), malformed JSON (`400`), oversized payload (`413`), rate limit (`429`), not found (`404`), and internal errors (`500`).
  - Database errors map to `503 SERVICE_UNAVAILABLE` without leaking SQL/stack traces.
- **Shared Engine Coupling (`src/shared/scoring.ts`):**
  - Directly re-exports `../../../frontend/src/lib/scoring` and `../../../frontend/src/types`.
  - `backend/tsconfig.json` sets `"rootDir": ".."` and includes `../frontend/src/lib/scoring.ts` and `../frontend/src/types/index.ts`. `backend/dist/` mirrors both `dist/backend/src/...` and `dist/frontend/src/...`.

### Database Schema (`backend/prisma/schema.prisma`)
- Single model: `Analysis` mapped to table `analyses`.
- Columns:
  - `id` (`UUID`, PK)
  - Inputs: `title`, `description`, `platform`, `category`, `targetAudience`, `hashtags` (`String[]`), `creatorFollowerCount` (`Int?`)
  - Optional historical engagement: `historicalViews`, `historicalLikes`, `historicalComments`, `historicalShares` (`Int?`)
  - Scores: `overallScore` (`Float`), `potentialLevel` (`String`), `factorScores` (`Json`)
  - Qualitative arrays: `strengths`, `weaknesses`, `improvements`, `alternativeHooks`, `contentVariations`, `platformSuggestions` (`String[]`)
  - Transparency flags: `isPrototype` (`Boolean`, default `true`), `historicalDataUsed` (`Boolean`, default `false`)
  - Future ownership: `userId` (`String?`, nullable, **not** a foreign key; no `User` table exists)
  - Timestamps: `createdAt`, `updatedAt`
- Indexes: `createdAt DESC`, `overallScore DESC`, `(platform, createdAt DESC)`, `(category, createdAt DESC)`, `userId`.
- **Important finding:** No `prisma/migrations/` directory exists in the repo. Schema synchronization relies on `prisma db push` (or migrations not yet committed).

### Frontend-to-Backend Feature Mapping

| Frontend Page | Component / Lib | Backend Endpoint | DB Table | Current Reality |
|---|---|---|---|---|
| `/` (`DashboardPage`) | `StatCard`, `PlatformBreakdownChart`, `ScoreDistributionChart` | None | None | **Mock/Hardcoded:** `DEMO_ANALYSES`, `DEMO_TRENDS`, `PLATFORM_BREAKDOWN` constants inside `src/app/page.tsx`. |
| `/analyze` (`AnalyzePage`) | `AnalysisForm`, `AnalysisResults`, `src/lib/api.ts` | `POST /api/analyze` | `analyses` | **Live:** Submits to Fastify API, validates, scores via shared engine, persists to PostgreSQL, displays result. |
| `/history` (`HistoryPage`) | `AnalysisList`, `AnalysisResults`, `src/lib/api.ts` | `GET /api/analyses`, `GET /api/analyses/:id`, `DELETE /api/analyses/:id` | `analyses` | **Live:** Server-side pagination, search, platform/category filtering, sorting, detail view, and deletion. |
| `/ideas` (`IdeasPage`) | `generateContentIdeas` in `src/lib/demo-data.ts` | None | None | **Mock:** Client-side deterministic generator with simulated `800ms` delay; not persisted. |
| `/trends` (`TrendsPage`) | `generateTrendTopics` in `src/lib/demo-data.ts` | None | None | **Mock:** Static 10-topic generator (`seed = 42`) with simulated `600ms` delay; labeled as mock data. |
| `/startup` (`StartupPage`) | `generateStartupAnalysis` in `src/lib/demo-data.ts` | None | None | **Mock:** Client-side generator with simulated `1000ms` delay; not persisted. |
| `/settings` (`SettingsPage`) | Static UI cards | None | None | **Static Info:** Displays env var names and phase status notices; no interactive controls or live health check. |

---

## 4. Verification Results (Tests, TypeChecks, Linting, Builds)

| Check | Command | Result | Scope & Observations |
|---|---|---|---|
| Backend Typecheck | `npm run typecheck` (`tsc --noEmit -p tsconfig.json`) | **PASSED** (exit `0`) | Full `backend/src`, `backend/tests`, and imported `frontend/src/lib/scoring.ts` & `types/index.ts`. |
| Backend Build | `npm run build` (`tsc -p tsconfig.build.json`) | **PASSED** (exit `0`) | Emits JS into `backend/dist/`. |
| Backend Tests (default pool) | `npm test` (`vitest run`) | **FAILED / TIMED OUT** (exit `1`) | Ran concurrently with frontend checks; both suites timed out in `beforeAll` hook (`10000ms` hook timeout / RPC timeout) under OneDrive I/O contention. |
| Backend Tests (single-fork) | `node ./node_modules/vitest/vitest.mjs run --pool=forks --poolOptions.forks.singleFork --testTimeout=30000 --hookTimeout=30000` | **PASSED** (`53/53` tests, `10.23s`) | `tests/api.test.ts` (`22` passed) with `disablePersistence: true`; `tests/persistence.test.ts` (`31` passed) against in-memory `FakeDb`. **No live PostgreSQL test executed.** |
| Frontend Typecheck | `npx tsc --noEmit` | **PASSED** (exit `0`) | All `frontend/src/**/*.ts(x)`. |
| Frontend Lint | `npm run lint` (`next lint`) | **STALLED / TIMED OUT** | Printed Next.js 16 `next lint` deprecation notice, then stalled >15 minutes without completing. |
| Frontend Tests | `npm test` & `vitest.mjs run --pool=forks --poolOptions.forks.singleFork` | **STALLED / TIMED OUT** | Stalled before runner output after >120s. |
| Frontend Build | `npm run build` (`next build`) | **STALLED / TIMED OUT** | Stalled after printing `next build` header (>90s). Pre-existing `.next/` directory exists from an earlier build. |

### Environment Diagnosis (Verified Fact)
Inspecting `backend/node_modules/vitest/vitest.mjs` and `frontend/node_modules/vitest/vitest.mjs` showed Windows file attributes `Archive, ReparsePoint`. The workspace resides under `OneDrive\Desktop\...` with OneDrive Files On-Demand reparse points, which severely throttles or stalls Node.js tooling (`next lint`, `next build`, `vitest`) when traversing large `frontend/node_modules` dependency graphs inside the execution environment.

---

## 5. Key Verified Bugs & Defects

1. **`ScoreDistributionChart.tsx` (`frontend/src/components/dashboard/ScoreDistributionChart.tsx`)**
   - `const animated = useRef(false);` is checked as `animated ? ... : '0%'` (lines 36, 49, 62) instead of `animated.current`, and `animated.current` is never updated. A `RefObject` is always truthy, so the animation never runs; `svgRef`, `barRef`, and `useEffect` are unused.
2. **`ScoreRing.tsx` (`frontend/src/components/ui/ScoreRing.tsx`)**
   - Lines 86–87 pass Tailwind utility fragments (`green-500`, `emerald-500`) to SVG `<stop stopColor=... />`. Standard CSS/SVG `stopColor` does not resolve Tailwind color names, breaking the intended ring gradient color.
   - Line 92 concatenates `text-white` with `text-green-400`/`text-yellow-400`/`text-red-400` without `cn()`.
3. **`ScoreBar.tsx` & `startup/page.tsx` Progress Bar Styling**
   - `gradient.replace('from-', 'bg-').replace('to-', '')` turns `'from-green-500 to-emerald-500'` into `'bg-green-500 emerald-500'` (invalid second class, missing `bg-gradient-to-r`).
4. **`trends/page.tsx` (`frontend/src/app/trends/page.tsx`)**
   - Line 33 calls `loadTrends()` inside `useState(() => { loadTrends(); })` instead of `useEffect`, triggering state updates during initial render/initializer.
   - `generateTrendTopics()` uses a hardcoded seed (`42`), so the "Refresh" button always returns identical data.
   - `Micro-Learning Moments` in `demo-data.ts` uses category `'Education'`, whereas `CONTENT_CATEGORIES` uses `'Educational'`.
5. **`AnalysisResults.tsx` (`frontend/src/components/analyze/AnalysisResults.tsx`)**
   - `onRegenerate` prop is accepted (and passed by `AnalyzePage`), and `RefreshCw` is imported, but `onRegenerate` is **never wired to any button** in the JSX. `PrototypeBadge` is also imported and unused.
6. **Dashboard Recent Analyses (`frontend/src/app/page.tsx`)**
   - Recent analysis cards apply `cursor-pointer` (line 293) with no `onClick` handler or `<Link>`.
   - `PlatformBreakdownChart.tsx` styles `'x'` bars as `#1f2937` against a dark `#0f1437` card background (very low contrast).
7. **Frontend vs. Backend Validation Mismatch**
   - `AnalysisForm.tsx` enforces `title >= 5`, `description >= 20`, `maxLength: 2000`.
   - Shared `validateAnalysisInput()` (`scoring.ts`) and `AnalyzeBodySchema` (`analysis.schema.ts`) enforce `title >= 4`, `description >= 15`, `maxLength: 5000`.
8. **Historical Engagement Input & Round-Trip Omission**
   - Backend (`AnalyzeBodySchema`, `AnalysisService`, `schema.prisma`, `AnalysisPersistence`) and `scoring.ts` support `historicalEngagement` (`views`, `likes`, `comments`, `shares`), and `AnalysisResults.tsx` displays a notice when it is missing — yet `AnalysisForm.tsx` has **no fields** to enter historical engagement, and `persistedToApiAnalysis` (`analysis.mapper.ts`) + `AnalysisResultSchema` drop the numeric `historicalEngagement` breakdown when returning stored analyses.
9. **Alternative Hooks Truncation Divergence**
   - `buildAnalysisResult()` creates 5 `alternativeHooks`, whereas `AnalysisService` truncates to `ALTERNATIVE_HOOK_COUNT = 3` before persisting/returning.

---

## 6. Verified Facts vs. Assumptions

- **Verified Facts:** All file listings, endpoints, Prisma models, component code, env var keys, and test/build execution outputs cited above were directly read or executed during this audit.
- **Assumptions / Unverified Areas:**
  - Live PostgreSQL connectivity and runtime execution (`docker compose up` + `prisma db push` + live HTTP requests between Next.js and Fastify) were **not** executed in this audit.
  - Because `next lint`, `next build`, and frontend `vitest` stalled in the OneDrive sandbox environment, runtime linting warnings, Next.js production bundle success, and `frontend/src/lib/scoring.test.ts` execution remain **unverified** in this environment.
