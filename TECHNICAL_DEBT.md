# Technical Debt, Bugs & Risks — Virality Checker Platform

**SDLC Phase:** Phase 1 — Baseline Assessment and Requirement Analysis  
**Date:** 2026-12-09

---

## 1. Critical & High-Priority UI / Functional Bugs

| ID | Location | Verified Issue | Impact |
|---|---|---|---|
| **BUG-01** | `frontend/src/components/dashboard/ScoreDistributionChart.tsx` (lines 21, 36, 49, 62) | `const animated = useRef(false)` is tested as `animated ? ... : '0%'` instead of `animated.current`, and `animated.current` is never mutated. `svgRef`, `barRef`, and `useEffect` are unused. | Progress bars work only accidentally because a Ref object is truthy; animation never triggers and dead refs pollute the component. |
| **BUG-02** | `frontend/src/components/ui/ScoreRing.tsx` (lines 85–88, 92) | `<stop stopColor={gradient.split(' ')[0].replace('from-', '')} />` passes Tailwind color token names (`green-500`, `emerald-500`) directly to SVG `stopColor`, which is invalid CSS/SVG color syntax. Line 92 also emits conflicting `text-white` and `text-*-400` classes without `cn()`. | Score ring gradient stroke does not render its intended green/yellow/red color. |
| **BUG-03** | `frontend/src/components/ui/ScoreBar.tsx` (line 68) & `frontend/src/app/startup/page.tsx` (line 315) | `gradient.replace('from-', 'bg-').replace('to-', '')` turns `'from-green-500 to-emerald-500'` into `'bg-green-500 emerald-500'` (invalid second class, missing `bg-gradient-to-r`). | Gradient bars render as a flat solid color with an invalid CSS class token. |
| **BUG-04** | `frontend/src/app/trends/page.tsx` (line 33) & `frontend/src/lib/demo-data.ts` (line 297, 300) | `useState(() => { loadTrends(); })` triggers an async state update inside a `useState` initializer instead of `useEffect`. `generateTrendTopics()` uses fixed seed `42` so "Refresh" never changes data. Category `'Education'` does not match `CONTENT_CATEGORIES` (`'Educational'`). | React strict-mode/hydration smell, non-functional Refresh button, and inconsistent category naming. |
| **BUG-05** | `frontend/src/components/analyze/AnalysisResults.tsx` (lines 6, 29) | Accepts `onRegenerate` prop (passed by `AnalyzePage`) and imports `RefreshCw` & `PrototypeBadge`, but never renders a regenerate button or `PrototypeBadge`. | Dead props/imports; users cannot re-run an analysis from the results screen. |
| **BUG-06** | `frontend/src/components/analyze/AnalysisForm.tsx` (lines 37–39, 83) vs `scoring.ts` & `analysis.schema.ts` | UI form requires `title >= 5`, `description >= 20`, `maxLength: 2000`; shared `validateAnalysisInput()` and backend `AnalyzeBodySchema` allow `title >= 4`, `description >= 15`, `maxLength: 5000`. | Inconsistent validation rules between form UI, unit-tested validator, and API schema. |
| **BUG-07** | `frontend/src/app/page.tsx` (line 293) & `PlatformBreakdownChart.tsx` (line 28) | Recent analysis cards have `cursor-pointer` with no click handler or link. `PlatformBreakdownChart` renders `'x'` bars in `#1f2937` against `#0f1437` dark background. | Misleading non-interactive pointer and near-invisible `'x'` bar chart contrast. |
| **BUG-08** | `frontend/src/lib/demo-data.ts` (lines 262–286) | `ctas` array uses single-quoted strings with `${params.niche.toLowerCase()}` placeholders patched via single `.replace()` calls; `ideas/page.tsx` leaves `getScoreGradient`, `CONTENT_CATEGORIES`, and `useEffect` unused. | Fragile template interpolation if a string repeats a placeholder; lint/dead-import noise. |

---

## 2. Architectural & Design Debt

### TD-01: Cross-Package Relative Coupling (`backend` importing `frontend/src`) *(Resolved)*
- **Resolution (`feature/phase-3-stabilization`):** Extracted shared scoring, domain types, reference constants, and validation helpers/bounds into `packages/shared` (`@virality/shared`) under root npm workspaces. Removed `backend/src/shared/scoring.ts` and duplicated `frontend/src/lib/scoring.ts` / `frontend/src/lib/scoring.test.ts`, switched both backend and frontend consumers to `@virality/shared` (keeping UI-only types in `frontend/src/types/index.ts`), updated `backend/tsconfig.json` / `backend/tsconfig.build.json` (`"rootDir": "src"`) to emit `backend/dist/server.js` cleanly with no `dist/frontend/` or `dist/backend/src/`, and updated `backend/package.json` `main` / `start` to `dist/server.js`.

### TD-02: Live PostgreSQL Migration Execution Pending Verification *(Migration History Added)*
- `backend/prisma/migrations/` now contains `migration_lock.toml`, `0001_baseline_analyses/migration.sql`, and `0002_widen_historical_engagement_bigint/migration.sql` (matching `backend/prisma/schema.prisma` offline), replacing the earlier lack of migration files.
- **Remaining Risk:** Running `prisma migrate resolve --applied` / `prisma migrate deploy` against a live PostgreSQL database remains unverified in this environment.

### TD-03: In-Memory Rate Limiting & No Distributed Store
- `@fastify/rate-limit` uses in-memory per-process counters.
- **Risk:** Horizontal scaling (multiple backend instances) bypasses per-IP rate limits until backed by Redis (`REDIS_URL`).

### TD-04: Historical Engagement Live PostgreSQL Verification Pending *(Code & Mocked Tests Resolved)*
- `AnalysisForm.tsx`, `analysis.schema.ts`, `persistedToApiAnalysis()`, and `analysis-persistence.service.ts` now accept, validate (`0..1,000,000,000,000`), persist (`BigInt?`), and safely serialize `historicalEngagement` values as JS `number`s (verified against in-memory `FakeDb`).
- **Remaining Risk:** End-to-end execution against a live PostgreSQL instance has not been performed yet.

### TD-05: Legacy Demo Scorer & Hook-Count Mismatch
- `frontend/src/lib/demo-data.ts` still contains `generateAnalysisResult()` (a random-seeded older prototype scorer with no callers) alongside `@virality/shared`'s scoring engine.
- `backend/src/services/analysis.service.ts` still slices `alternativeHooks` to `ALTERNATIVE_HOOK_COUNT` (`3`) while `@virality/shared` `buildAnalysisResult()` generates `5`.

### TD-06: Environment Configuration Drift
- `frontend/.env.local` contains unused server-side placeholders (`DATABASE_URL`, `REDIS_URL`, `ML_SERVICE_URL`) and omits `NEXT_PUBLIC_API_URL` (relying on hardcoded fallback `http://localhost:4000`).
- `backend/.env` only specifies `DATABASE_URL`, relying on code defaults for all other variables.

---

## 3. Security & Privacy Risks

1. **No Authentication / Authorization (`SEC-01`):**
   - `GET /api/analyses`, `GET /api/analyses/:id`, `POST /api/analyze`, and `DELETE /api/analyses/:id` are public and unauthenticated.
   - `userId` in `analyses` is nullable and never populated or filtered. Any client can view or delete any stored analysis.
2. **Missing HTTP Security Headers (`SEC-02`):**
   - Backend does not register `@fastify/helmet` (no CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options` headers on API responses).
3. **CORS Wildcard / Origin Configuration (`SEC-03`):**
   - `config.ts` supports `CORS_ORIGINS=*`, which reflects any origin if misconfigured in production. Must be strictly constrained per environment.
4. **No Trust Proxy Configuration (`SEC-04`):**
   - `@fastify/rate-limit` keys by `request.ip`, and `app.ts` does not configure `trustProxy`. Behind a reverse proxy/load balancer, all users could share a single proxy IP rate-limit bucket.
5. **Sensitive Data & Secrets Hygiene (`SEC-05`):**
   - `frontend/.env.local` includes `DATABASE_URL` and `REDIS_URL` even though Next.js client/browser code should never hold DB credentials; ensure `.env*` files stay gitignored once Git is initialized.

---

## 4. Tooling, Testing & Operational Debt

1. **OneDrive Files On-Demand (`ReparsePoint`) Stalls (`OPS-01`):**
   - The project resides inside `C:\Users\satya\OneDrive\Desktop\...` with `Archive, ReparsePoint` attributes on `node_modules`.
   - `next lint`, `next build`, and frontend `vitest` stalled in this environment, and default backend `vitest` worker threads timed out under I/O contention (only passing `53/53` with `--pool=forks --poolOptions.forks.singleFork --testTimeout=30000`).
2. **No Git Version Control (`OPS-02` — Resolved):**
   - Repository is now initialized with root `.gitignore`, `main`, `develop`, and feature-branch workflow, and verified commit history.
3. **Zero UI / Component / E2E Tests & No Live DB Tests (`OPS-03`):**
   - Backend tests (`62` tests) use `FakeDb` or `disablePersistence: true`; no integration test runs against live PostgreSQL.
   - Unit and client integration suites exist for `@virality/shared` (`34` tests in `packages/shared/tests/scoring.test.ts`) and frontend helpers/API client (`13` tests in `frontend/src/lib/stabilization.test.ts`), while zero React Testing Library component tests or Playwright E2E tests exist for UI flows.
4. **React Hook / ESLint Cleanup (`OPS-04`):**
   - `ScoreBar.tsx` and `ScoreRing.tsx` `useEffect` hooks read `animatedScore` without listing it in dependency arrays; `next lint` is deprecated in Next.js 15/16.
5. **Documentation Drift (`OPS-05`):**
   - `frontend/README.md` still lists Fastify, PostgreSQL, and Prisma as *"Backend (Planned)"* / *"Database (Planned)"*, even though Phases 3–4 already implemented them in `backend/`. `SettingsPage` similarly claims *"Database setup is pending"* and *"content ideas are stored here"*.
