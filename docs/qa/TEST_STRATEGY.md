# Software Test Strategy — Virality Checker Platform

- **Phase:** Phase 4 — Step 1 (Planning Only)
- **Target Branch:** `feature/phase-3-stabilization` (`af82357`)
**Scope Principle:** Test **real implemented capabilities** thoroughly across unit, database-backed integration, component, and end-to-end layers while explicitly separating **mock/demo UI routes** and excluding **unimplemented future features** (Authentication, Product Predictor, Campaign Simulator, Python ML Service, Redis).

---

## 1. Current Baseline & Coverage Honest Accounting

As of commit `af82357`, the repository contains **109** existing automated unit/in-process tests (verified previously during Phase 3 stabilization; **not** re-executed during this planning step):

| Workspace | Existing Test File(s) | Test Count | Execution Mechanism / Isolation | Known Limitation |
|---|---|---|---|---|
| `@virality/shared` | `packages/shared/tests/scoring.test.ts` | 34 | Pure Vitest unit tests | None for pure scoring; does not cover consumer UI wiring |
| `frontend` | `frontend/src/lib/stabilization.test.ts` | 13 | Vitest + mocked `global.fetch` | **0** React Testing Library (DOM/component) tests; **0** Playwright browser tests |
| `backend` | `backend/tests/api.test.ts` | 27 | Fastify `app.inject` (`disablePersistence: true`) | Persistence disabled (`health` reports `unknown`, no DB calls) |
| `backend` | `backend/tests/persistence.test.ts` | 35 | Service unit + `app.inject` against `FakeDb` | **0** tests against real PostgreSQL 16 or generated `@prisma/client` query engine |
| **Total** | **4 files** | **109** | **No live DB, no DOM UI, no browser E2E, no CI** | Live DB migration, BigInt Prisma driver parity, UI behavior, and E2E remain unverified |

---

## 2. Test Pyramid & Layer Definitions

### A. Unit Testing
- **Purpose:** Verify deterministic pure functions, validation bounds, type adapters, BigInt safety guards, and scoring invariants rapidly without network, DOM server, or database dependencies.
- **Tools:** Vitest across `packages/shared`, `backend`, and `frontend`.
- **In-Scope:**
  - `@virality/shared`: `analyzeContent()`, `buildAnalysisResult()`, `validateAnalysisInput()`, scoring factor weights (`0.25/0.20/0.15/0.20/0.10/0.10`), `potentialLevel` cutoffs (`70`/`40`), `MAX_HISTORICAL_ENGAGEMENT_METRIC` (`1_000_000_000_000`), `MAX_CREATOR_FOLLOWER_COUNT` (`2_000_000_000`).
  - Frontend helpers: `parseOptionalInt()` (`1e3` -> `1000`, decimal rejection, negative rejection, unsafe JS int rejection, empty string -> `undefined`), `validateAnalyzeForm()`, `buildHistoricalEngagement()`, `buildAnalyzePayload()`, `api.ts` `ApiError` & network timeout/failure mapping.
  - Backend pure/unit logic: `loadConfig()` environment validation (`DATABASE_URL`, `CORS_ORIGINS`, numeric env limits), `analysis-persistence.service.ts` conversion guards (`toSafeInt`, `toStoredBigInt`, `fromStoredBigInt` `MAX_SAFE_INT_BIGINT` bound, `normalizeListParams`), `analysis.mapper.ts` null-handling.
- **Acceptance Criteria:** 100% deterministic pass rate; zero shared-scoring formula regressions; full boundary matrix coverage (`0`, `1`, `1e3`, `INT4_MAX`, `INT4_MAX + 1`, `MAX`, `MAX + 1`, `-1`, `1.5`, `Number.MAX_SAFE_INTEGER + 1`, `1e20`, `""`).

### B. Backend Integration Testing (Split Explicitly into B1 vs. B2)
Phase 4 strictly distinguishes **mocked-persistence tests** from **live PostgreSQL integration tests**:

1. **Tier B1 — In-Process HTTP & FakeDb Contract Tests (Existing)**
   - **Purpose:** Fast regression verification of Fastify routing, TypeBox/Ajv error envelopes (`400`, `413`, `500`, `503`), and repository service mapping logic using `FakeDb` / `disablePersistence: true`.
   - **Limitation:** Does **not** test Prisma SQL generation, PostgreSQL `BIGINT`/`INT4` storage types, case-insensitive `ILIKE` search, PostgreSQL `$transaction` isolation, or migration SQL correctness.

2. **Tier B2 — Live PostgreSQL 16 Integration Tests (New in Phase 4)**
   - **Purpose:** Prove end-to-end persistence and schema compatibility against a real **dedicated ephemeral** `postgres:16-alpine` container attached to a **run-ID-labeled unique Docker volume** (`DATABASE_URL` targeting `127.0.0.1:<published_host_port>`, `docker inspect` verifying exact `127.0.0.1:<published_host_port> -> 5432/tcp` mapping, `inet_server_port()` verified against Postgres's internal listening port `5432`, and exact `current_database()` verified) using real `PrismaClient` (`@prisma/client`).
   - **Tools:** Vitest (Node environment, sequential execution) + dedicated ephemeral `postgres:16-alpine` container + run-labeled unique Docker volume (`TEST_ENVIRONMENT.md` Section 3) + Prisma CLI (`migrate deploy`, `migrate resolve`).
   - **In-Scope:**
     - Clean database migration (`TC-DB-01`: `0001_baseline_analyses` -> `0002_widen_historical_engagement_bigint`) in its own dedicated ephemeral container after passing independent pre-flight host-to-container port, container/volume label, internal `inet_server_port()` (`5432`), and `current_database()` checks, followed by ownership-verified teardown.
     - Simulated legacy pre-migration DB upgrade rehearsal (`TC-DB-02`) in a **separate** clean dedicated ephemeral container with independent pre-flight checks and ownership-verified teardown: verify complete baseline schema parity (all 26 columns, types, nullability, defaults, PK, and all 5 secondary indexes matching `0001_baseline_analyses/migration.sql`) and verify seeded row counts + exact values **before** marking `0001` applied (`prisma migrate resolve --applied 0001_baseline_analyses`), apply `0002`, and compare post-migration row counts + every historical metric and follower value. Never mark migrations applied solely on table existence.
     - Functional & outage/recovery integration tests (`TC-DB-03`–`TC-DB-07`) running in a **separate** dedicated ephemeral environment (`0001` + `0002` cleanly deployed, never reusing `TC-DB-01` or `TC-DB-02` state): `POST /api/analyze` -> SQL `INSERT` -> `GET /api/analyses/:id` -> SQL `SELECT` round-trip with `0`, `2_147_483_647` (`INT4_MAX`), `5_000_000_000` (`> INT4_MAX`), and `1_000_000_000_000` (`MAX`) ensuring `bigint` columns store and serialize cleanly to JSON numbers (never `BigInt` `TypeError`).
     - `GET /api/analyses` search (`mode: 'insensitive'`), platform/category filtering, deterministic sorting (`createdAt` / `overallScore`), pagination, and `$transaction` consistency.
     - `DELETE /api/analyses/:id` confirmation and subsequent `404` (`P2025` handled properly).
     - `GET /api/health` readiness & Prisma reconnection (`TC-DB-07`): verify temporary outage (`503`) and automatic connection-pool recovery (`200`) using bounded retries on the **same** Fastify instance and already-initialized `PrismaClient`; separately test invalid credentials and nonexistent database using **independent** Fastify + `PrismaClient` test instances configured with those misconfigured `DATABASE_URL` values (never mutating credentials on an already-initialized `PrismaClient`), and document observed timeout behavior (noting `/api/health` `$queryRaw` currently lacks an explicit query-timeout wrapper).
   - **Acceptance Criteria:** Zero skipped tests; zero Prisma runtime type errors; 100% row/value preservation on `0001 -> 0002` upgrade rehearsal; strict pre-flight container/port/volume/DB identity verification (abort on uncertainty) and ownership-verified run-scoped teardown only.

### C. Frontend Component & Integration Testing
- **Purpose:** Verify React client component rendering, form validation UX, async API state transitions, error recovery, accessibility semantics, and transparent labeling without requiring a full browser for fast feedback.
- **Proposed Tools (to be added in Phase 4 Step 2C):** `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` environment for component specs alongside Vitest + mocked `api.ts` (or MSW in a later decision).
- **In-Scope:**
  - `AnalysisForm`: required field validation errors, optional Historical Engagement expand/collapse, scientific notation (`1e3`) and overflow rejection messages, disabled loading state during submission, follower & engagement payload construction.
  - `AnalysisResults`: score ring/bars rendering, **conditional `Prototype Estimate` notice strictly when `result.isPrototype === true`**, `Re-run Analysis` button visibility and callback invocation when `onRegenerate` is provided, historical engagement badge/metrics display (`historicalDataUsed` vs `views = 0`), and clipboard copy behavior (explicitly separating **defect-characterization `TC-FE-05A`** reproducing unhandled rejection at `AnalysisResults.tsx:38` from **post-fix acceptance `TC-FE-05B`** after remediation).
  - `AnalyzePage`: error banner display on `503`/network failure (never falling back to fake data), `handleRegenerate` preserving submitted inputs, smooth scroll / state reset on "Analyze Another".
  - `HistoryPage` & `AnalysisList`: initial skeleton loader, debounced `350ms` search query firing, platform/category filter reset to `page = 1`, out-of-order response guard (`requestId`), sort dropdown, pagination controls, empty state copy ("No analyses yet" vs "No analyses found"), retry CTA on failure, delete confirmation modal (cancel vs confirm), row selection detail view (explicitly separating **defect-characterization `TC-FE-10A`** on `AnalysisList.tsx:163` `<div onClick>` from **post-fix keyboard acceptance `TC-FE-10B`**).
  - `SettingsPage` & `Sidebar`: API health check status badge (`Checking...` -> `Reachable` / `Unreachable`), mobile drawer open/close.
  - Mock/Demo pages (`/`, `/ideas`, `/trends`, `/startup`): light smoke tests verifying Prototype/Mock disclaimers remain visible.
- **Defect-Test Policy:** Pre-fix **defect-characterization tests** (`TC-FE-05A`, `TC-FE-10A`) verify reproducible bug evidence only and MUST NEVER be reported as passing feature/implementation tests. Once remediation fixes are approved, **post-fix acceptance tests** (`TC-FE-05B`, `TC-FE-10B`) verify desired user behavior.
- **Acceptance Criteria:** All core user states (loading, success, empty, validation error, API 503 failure, regenerate, delete modal) covered and passing deterministically.

### D. End-to-End (E2E) Testing (Playwright)
- **Purpose:** Verify genuine browser-to-Next.js-to-Fastify-to-PostgreSQL integration across real HTTP calls, headers, CORS, routing, hydration, and DOM events.
- **Proposed Tool (to be installed in Phase 4 Step 2D):** `@playwright/test` (Chromium baseline; responsive desktop `1280x800` + mobile `390x844` viewport).
- **Implemented User Journeys In-Scope:**
  1. **TC-E2E-01:** Open `/analyze`, fill valid content (without optional historical engagement), submit, verify scored results render with `Prototype Estimate` notice, navigate to `/history`, confirm saved entry appears.
  2. **TC-E2E-02:** Submit `/analyze` with `creatorFollowerCount` (`1e5`) and historical engagement including values `> INT4_MAX` (`views: 5000000000`, `likes: 12000000`, `comments: 0`, `shares: 250000`), verify historical breakdown renders and persists accurately when reopened in `/history` detail.
  3. **TC-E2E-03:** Submit invalid inputs (`title` < 4 chars, invalid decimal in `views`, value > `1_000_000_000_000`), confirm inline errors prevent API request (`POST /api/analyze` not sent).
  4. **TC-E2E-04:** Click `Re-run Analysis` on `/analyze` results view and verify a second analysis completes cleanly.
  5. **TC-E2E-05:** Full `/history` lifecycle: search by keyword, filter by platform & category, toggle sort order, paginate across `> 10` records, open detail view, delete record via confirmation modal, verify count drops and record returns `404` / no longer appears.
  6. **TC-E2E-06:** Outage resilience: simulate/point at unavailable backend (`503` / stopped API) -> `/analyze` displays error alert without fake results, `/history` offers `Try again`, `/settings` displays `Unreachable`.
  7. **TC-E2E-07:** Prototype honesty & mobile nav: open mobile drawer via `Sidebar`, visit `/`, `/ideas`, `/trends`, `/startup`, verify Prototype/Demo disclaimers render with zero console/hydration errors.
- **Explicitly Blocked / Future Scope:**
  - Registration, Login, Session Refresh, Logout, Password Update (`/api/auth/*`) -> **Blocked (not implemented)**.
  - Cross-user authorization / data isolation -> **Blocked (no `User` model / open endpoints)**.
  - Product Predictor, Campaign Simulator, ML predictions, Redis cache hits -> **Future Scope**.

### E. Security & Reliability Testing (Non-Destructive)
- **Purpose:** Verify implemented defenses work reliably without leaking sensitive internals, and track unimplemented security controls honestly prior to any public/multi-user release.
- **Scope (Non-Destructive Only):**
  - Schema enforcement & rejection of malformed JSON (`400 INVALID_JSON`), unknown enums, oversized titles/descriptions, extra field stripping/validation, and `> 65536` byte request bodies (`413 PAYLOAD_TOO_LARGE`).
  - Rate limiter trigger (`429 RATE_LIMIT_EXCEEDED` after `RATE_LIMIT_MAX` requests within `RATE_LIMIT_WINDOW_MS`, while `/api/health` remains exempt).
  - Strict CORS preflight (`OPTIONS`) & origin enforcement against `CORS_ORIGINS` allowlist.
  - Log inspection test verifying `authorization`, `cookie`, and `x-api-key` headers are redacted (`[Redacted]`).
  - Negative DB & fault injection tests verifying `500`/`503` JSON responses never expose stack traces, PostgreSQL table/column names, or `DATABASE_URL` credentials.
  - Parameterized SQL integrity & XSS inertness (`TC-SEC-04`): verify Prisma stores SQL/script metacharacters safely in PostgreSQL returning unmodified UTF-8 strings inside `application/json` (JSON responses must **not** HTML-escape text), while React renders script-like content strictly as inert text in the DOM.
  - Boundary / DoS check on `GET /api/analyses?page=999999999` (separating defect-characterization `TC-SEC-05A` documenting current unbounded `ListAnalysesQuerySchema.page` behavior from post-fix acceptance `TC-SEC-05B`).
  - Dependency security review: execute a **fresh `npm audit`** in Step 4.2B (the 19 vulnerabilities noted during Phase 3 clean install are historical evidence only and must not be assumed current without re-running).
  - **Out-of-Scope:** External network attacks, destructive load floods against shared infrastructure, credential cracking, or exploit attempts.

### F. Performance Testing (**Provisional Targets — Unmeasured**)
*Note: Zero load or latency measurements have been collected yet. Targets below are provisional engineering goals for local/single-node PostgreSQL 16 validation in Step 4.2E and remain subject to approval:*

| Scenario | Metric | Provisional Target | Condition / Dataset |
|---|---|---|---|
| `POST /api/analyze` (heuristic + SQL `INSERT`) | p95 Latency | `< 100 ms` *(aligned with NFR-3 heuristic budget)* | Single warm local Fastify + Docker Postgres 16 node |
| `GET /api/analyses` (list + filter/search) | p95 Latency | `< 150 ms` | `1,000` seeded `analyses` rows, `pageSize = 20` |
| `GET /api/health` (DB `SELECT 1` probe) | p95 Latency | `< 30 ms` | Healthy local Postgres 16 container |
| Frontend `/analyze` & `/history` SSR/hydration | Initial Interactive (Playwright) | `< 2.5 s` | Local production build (`next start`), warm Node runtime |
| Sustained nominal API traffic | Error Rate | `0%` unexpected `5xx` | Sequential + moderate concurrency (within rate limit) |

---

## 3. Quality Gates & Exit Criteria for Phase 4

Phase 4 testing will not be signed off until:
1. All existing and newly added workspace unit tests (`@virality/shared`, `frontend`, `backend`) pass (`0` failures, `0` silent skips).
2. Both Prisma migrations (`0001` + `0002`) pass deployment against dedicated ephemeral PostgreSQL 16 test containers (`TC-DB-01` + `TC-DB-02` full baseline schema/data verification) with run-scoped teardown.
3. Live PostgreSQL backend integration suite (`TC-DB-03`–`TC-DB-07`) passes with real `BigInt` round-trips and verified bounded Prisma reconnection on DB outage/recovery.
4. Frontend component tests (`AnalysisForm`, `AnalysisResults`, `HistoryPage`, `SettingsPage`) and core Playwright E2E journeys (`TC-E2E-01` through `TC-E2E-07`) pass. Any **defect-characterization tests** (`TC-FE-05A`, `TC-FE-10A`, `TC-SEC-05A`) are tracked distinctly as bug evidence and **never** reported as passing feature implementations; post-fix acceptance (`-B` variants) or owner-approved waivers govern closure.
5. CI workflow runs cleanly end-to-end (`npm ci` + `npm run prisma:generate` + `npm run build:shared` + `npm run typecheck` + `npm run lint` + tests + `npm run build`).
6. Fresh `npm audit` and all blocker classifications in `RISK_REGISTER.md` (**QA Sign-Off Blocker**, **Public Production Blocker**, **Step-Specific Blocker**, **Controlled Single-User Prototype Exception**) are resolved or explicitly documented per target readiness tier.
