# QA & Technical Risk Register — Virality Checker Platform

- **Phase:** Phase 4 — Step 1 (Planning Only)
- **Branch / Commit Audited:** `feature/phase-3-stabilization` @ `af82357`
**Note on Scope:** Risks below combine the mandated Phase 4 review areas with defects/gaps directly observed during source inspection on `af82357`. None have been modified or fixed during this planning step.

### Blocker Classification Definitions
- **QA Sign-Off Blocker:** Must be closed before Phase 4 QA can be signed off (even for controlled prototype readiness).
- **Public Production Blocker:** Hard block against multi-user, internet-facing, or non-prototype deployment regardless of Phase 4 prototype QA pass.
- **Step-Specific Blocker:** Blocks starting or completing a specific Phase 4 execution step (as named) until evidence is collected.
- **Controlled Single-User Prototype Exception:** Explicitly waived *only* for isolated, single-operator local prototype evaluation when non-prototype public hosting is prohibited; revokes automatically before any production deployment.

---

## Risk Matrix Summary

| Risk ID | Title | Likelihood | Impact | Priority | Blocker Classification |
|---|---|---|---|---|---|
| **RISK-001** | No verified live PostgreSQL migration execution (`0001` & `0002`) | Medium | Critical | **P0** | **QA Sign-Off Blocker**; **Public Production Blocker**; **Step-Specific Blocker** (`Step 4.2A` before `4.2D`) |
| **RISK-002** | Backend tests rely solely on `FakeDb` / `disablePersistence` | High | Critical | **P0** | **QA Sign-Off Blocker**; **Public Production Blocker**; **Step-Specific Blocker** (`Step 4.2A` before `4.2D`) |
| **RISK-003** | Zero Playwright end-to-end browser coverage | High | High | **P0** | **QA Sign-Off Blocker**; **Public Production Blocker**; **Step-Specific Blocker** (`Step 4.2D`) |
| **RISK-004** | No automated CI/CD workflow enforcing checks on changes | High | High | **P0** | **QA Sign-Off Blocker**; **Public Production Blocker**; **Step-Specific Blocker** (`Step 4.2B`) |
| **RISK-009** | Unauthenticated public endpoints & absent user ownership (`userId: null`) | Certain | Critical | **P0** *(Prod)* | **Public Production Blocker**; **Controlled Single-User Prototype Exception** *(Phase 4 local/single-operator QA only)* |
| **RISK-008** | Zero React/DOM component tests for frontend forms, results, and history | High | High | **P1** | **QA Sign-Off Blocker**; **Step-Specific Blocker** (`Step 4.2C`) |
| **RISK-005** | Prior `npm audit` reported 19 vulnerabilities (unverified current state) | Medium | High | **P1** | **Step-Specific Blocker** (`Step 4.2B` triage); **Public Production Blocker** *(if runtime high/critical CVEs)*; optional **Controlled Single-User Prototype Exception** *(dev-only advisories)* |
| **RISK-006** | npm 11 `allow-scripts` policy skips `@prisma/client` postinstall on `npm ci` | High | Medium | **P1** | **Step-Specific Blocker** (`Step 4.2B` CI verification); non-blocker once CI passes cleanly |
| **RISK-010** | Missing Fastify security headers (`helmet`), `trustProxy`, & wildcard CORS option | Medium | High | **P1** | **Public Production Blocker**; **Controlled Single-User Prototype Exception** *(localhost test scope with explicit `CORS_ORIGINS`)* |
| **RISK-011** | Unbounded `page` query parameter (`OFFSET` SQL DoS / numeric overflow vector) | Medium | Medium | **P2** | **Step-Specific Blocker** (`Step 4.2E` verification); **Public Production Blocker** *(unless capped or waived)* |
| **RISK-012** | Unhandled `navigator.clipboard.writeText` rejection in `AnalysisResults` & `IdeasPage` | Medium | Low | **P2** | **Non-Blocking Defect** *(tracked in `Step 4.2C` via `TC-FE-05A`/`05B`)* |
| **RISK-013** | Keyboard accessibility gap (`div[onClick]`) & missing `onRegenerate` in `/history` detail | Medium | Medium | **P2** | **Non-Blocking Defect** *(tracked in `Step 4.2C` via `TC-FE-10A`/`10B`)* |
| **RISK-007** | Legacy unused `generateAnalysisResult()` dead code remains in `demo-data.ts` | Low | Low | **P3** | **Non-Blocker** *(cleanup debt)* |
| **RISK-014** | Stale documentation notes (`frontend/README.md` arch tree, `frontend/.env.example`) | Low | Low | **P3** | **Non-Blocker** *(documentation debt)* |

---

## Detailed Risk Records

### RISK-001 — No Verified Live PostgreSQL Migration Execution
- **Description & Evidence:** `backend/prisma/migrations/0001_baseline_analyses/migration.sql` and `0002_widen_historical_engagement_bigint/migration.sql` exist and validated offline against `schema.prisma`, but neither `prisma migrate deploy` nor `prisma migrate resolve` has ever been executed against a running PostgreSQL 16 instance.
- **Likelihood:** Medium | **Impact:** Critical | **Priority:** **P0**
- **Blocker Classification:** **QA Sign-Off Blocker**, **Public Production Blocker**, and **Step-Specific Blocker** (Step `4.2A` must close before Step `4.2D` E2E or sign-off).
- **Mitigation:** Execute `TC-DB-01` and `TC-DB-02` in Phase 4 Step 4.2A inside dedicated ephemeral PostgreSQL 16 containers with `127.0.0.1:<published_host_port>` `DATABASE_URL`, verified `docker inspect` host-to-`5432` port mapping, `qa.run`-labeled unique volumes, internal `inet_server_port()` (`5432`), `current_database()`, and ownership-verified teardown. For `TC-DB-02`, verify complete `0001` baseline schema parity (all 26 columns, PK, and 5 indexes) plus seeded row counts/values before marking `0001` applied, apply `0002`, and compare all post-migration rows and metrics.
- **Required Evidence to Close:** Recorded terminal logs of `TC-DB-01` and `TC-DB-02` showing full schema verification, `100%` row and metric preservation across `0001 -> 0002`, and `prisma migrate status` reporting up to date.

### RISK-002 — Backend Persistence Tests Rely Only on `FakeDb` / `disablePersistence`
- **Description & Evidence:** `backend/tests/persistence.test.ts` (35 tests) injects `FakeDb` and `backend/tests/api.test.ts` (27 tests) passes `disablePersistence: true`. Real `@prisma/client` queries, `mode: 'insensitive'` SQL filtering, `$transaction` isolation, `P2025` error codes, and PostgreSQL `BIGINT` -> JavaScript `number` mapping have not been exercised against Postgres.
- **Likelihood:** High | **Impact:** Critical | **Priority:** **P0**
- **Blocker Classification:** **QA Sign-Off Blocker**, **Public Production Blocker**, and **Step-Specific Blocker** (Step `4.2A` must close before Step `4.2D` E2E).
- **Mitigation:** Add a live PostgreSQL 16 integration suite (`Step 4.2A`) running against a dedicated ephemeral container with a `qa.run`-labeled unique volume exercising `POST /api/analyze`, `GET /api/analyses`, `GET /api/analyses/:id`, `DELETE /api/analyses/:id`, `GET /api/health` bounded pool reconnection on the same Fastify/`PrismaClient` instance plus separate independent instances for permanent failure checks (`TC-DB-07`), and `BigInt` boundaries (`0`, `2_147_483_648`, `1_000_000_000_000`) through real `PrismaClient`.
- **Required Evidence to Close:** Dedicated PostgreSQL integration test command output with `TC-DB-03`–`TC-DB-07` passing against a live container (`0` mocks).

### RISK-003 — Zero Playwright End-to-End Browser Suite
- **Description & Evidence:** `@playwright/test` is not installed (`frontend/package.json`). No full-stack automated verification tests real browser form submission, Next.js client routing, CORS headers, or persisted UI reload.
- **Likelihood:** High | **Impact:** High | **Priority:** **P0**
- **Blocker Classification:** **QA Sign-Off Blocker**, **Public Production Blocker**, and **Step-Specific Blocker** (closes in Step `4.2D`).
- **Mitigation:** Install and configure Playwright in Phase 4 Step 4.2D running against built Next.js + Fastify + dedicated ephemeral PostgreSQL container (`TC-E2E-01`..`TC-E2E-07`).
- **Required Evidence to Close:** Playwright HTML/JSON run report showing `TC-E2E-01`..`TC-E2E-07` passing across desktop and mobile viewports.

### RISK-004 — No CI/CD Workflow
- **Description & Evidence:** Repository contains no `.github/workflows/` directory. Workspace builds, Prisma generation, lint, typechecks, and `109` existing tests run only manually.
- **Likelihood:** High | **Impact:** High | **Priority:** **P0**
- **Blocker Classification:** **QA Sign-Off Blocker**, **Public Production Blocker**, and **Step-Specific Blocker** (closes in Step `4.2B`).
- **Mitigation:** Implement GitHub Actions CI workflow in Step 4.2B running on Ubuntu + PostgreSQL 16 service container in exact workspace order (`npm ci` -> `npm run prisma:generate` -> `npm run build:shared` -> typecheck -> lint -> unit & DB integration tests -> production builds).
- **Required Evidence to Close:** Passing CI workflow file `.github/workflows/ci.yml` validated on push/PR.

### RISK-005 — Historical Dependency Audit Findings (19 Vulnerabilities Priorly Reported)
- **Description & Evidence:** During prior Phase 3 Step 2B.3 `npm ci` verification, npm reported 19 vulnerabilities. *Note: Those counts are historical context only and may have shifted; current severity, transitive paths, and runtime exploitability are unverified.*
- **Likelihood:** Medium | **Impact:** High | **Priority:** **P1**
- **Blocker Classification:** **Step-Specific Blocker** (must run fresh `npm audit` and triage in Step `4.2B`); **Public Production Blocker** if critical/high runtime (`dependencies`) CVEs remain unpatched; dev/build-only transitive advisories may carry a temporary **Controlled Single-User Prototype Exception** if documented with rationale.
- **Mitigation:** Run a fresh `npm audit --json` in Step 4.2B (`TC-SEC-06`) without blind `npm audit fix --force`; triage production (`dependencies`) vs build/dev (`devDependencies`) advisories separately before any approved version updates.
- **Required Evidence to Close:** Timestamped fresh `npm audit` report with written severity triage and disposition per advisory.

### RISK-006 — npm 11 Install-Script Policy Skips Prisma Client Generation
- **Description & Evidence:** Under npm 11 (`allow-scripts = [""]`), `npm ci` skips `@prisma/client` / `prisma` install hooks, leaving the client ungenerated after clean installs unless `npm run prisma:generate` is executed. Mitigated in root `package.json` scripts (`test:backend`, `build:backend`, `typecheck:backend`, `dev:backend`) and `frontend/README.md`, but manual standalone subpackage runs or misconfigured CI could fail.
- **Likelihood:** High | **Impact:** Medium | **Priority:** **P1**
- **Blocker Classification:** **Step-Specific Blocker** (must be proven inside Step `4.2B` clean CI runner); non-blocking for QA sign-off / production once CI clean-runner validation passes.
- **Mitigation:** Verify the documented fresh clean-install sequence (`npm ci` -> `npm run prisma:generate` -> `npm test` -> `npm run build`) inside CI clean runners.
- **Required Evidence to Close:** Clean CI job log proving `prisma:generate` succeeds immediately after `npm ci`.

### RISK-007 — Legacy `generateAnalysisResult()` Remains in `frontend/src/lib/demo-data.ts`
- **Description & Evidence:** `frontend/src/lib/demo-data.ts:46` still defines an unused pseudo-random `generateAnalysisResult()` helper using `seededRandom` (unlike the real deterministic `@virality/shared` engine). Leaving it increases risk of accidental re-import.
- **Likelihood:** Low | **Impact:** Low | **Priority:** **P3**
- **Blocker Classification:** **Non-Blocker** (technical cleanup debt).
- **Mitigation:** Verify via grep/static check that zero active files import `generateAnalysisResult`; track removal for a clean refactoring commit outside QA planning.
- **Required Evidence to Close:** Static search confirmation (and/or deletion in an approved cleanup commit + passing frontend build/tests).

### RISK-008 — Zero Frontend Component / DOM Tests
- **Description & Evidence:** `frontend/src/lib/stabilization.test.ts` tests only utility modules (`demo-data`, `api`, `analyze-input`) without rendering JSX. Complex UI components (`AnalysisForm.tsx`, `AnalysisResults.tsx`, `HistoryPage`, `AnalysisList.tsx`, `SettingsPage`, `Sidebar`) have 0 automated DOM tests.
- **Likelihood:** High | **Impact:** High | **Priority:** **P1**
- **Blocker Classification:** **QA Sign-Off Blocker** and **Step-Specific Blocker** (closes in Step `4.2C` before E2E Step `4.2D` / Phase 4 sign-off).
- **Mitigation:** Add Vitest + React Testing Library (`jsdom`) component suite in Step 4.2C covering conditional `isPrototype`, `onRegenerate`, validation rendering, debounce, stale response guard (`requestId`), delete modal, `SettingsPage` health states, plus React inert text checks (`TC-SEC-04`). Note defect-characterization tests (`TC-FE-05A`, `TC-FE-10A`) do not satisfy feature coverage until remediated (`-B` acceptance tests).
- **Required Evidence to Close:** Passing RTL component test suite covering `TC-FE-01`..`TC-FE-04`, `TC-FE-06`..`TC-FE-09`, `TC-FE-11`..`TC-FE-12` (plus `-B` post-fix acceptance `TC-FE-05B` / `TC-FE-10B` or documented owner triage following characterization `TC-FE-05A` / `TC-FE-10A`).

### RISK-009 — Unauthenticated API Endpoints & Lack of User Isolation
- **Description & Evidence:** `POST /api/analyze`, `GET /api/analyses`, `GET /api/analyses/:id`, and `DELETE /api/analyses/:id` enforce no authentication or authorization; `Analysis.userId` is always stored as `null`. Anyone reaching the API can read or delete all analyses.
- **Likelihood:** Certain | **Impact:** Critical | **Priority:** **P0 (Production)**
- **Blocker Classification:** **Public Production Blocker (HARD BLOCK)**; granted an explicit **Controlled Single-User Prototype Exception** strictly for isolated local single-operator Phase 4 QA evaluation and non-public prototype demos.
- **Mitigation:** Explicitly scope Phase 4 QA Sign-Off as **Single-User Prototype Readiness** under local loopback isolation and block public/multi-user production deployment until Phase 5 Authentication & Ownership scoping ship.
- **Required Evidence to Close:** Phase 5 Auth routes, JWT/session tests, and owner-scoped `401`/`403`/`404` integration tests.

### RISK-010 — Missing Security Headers, `trustProxy`, & Permissive Production CORS Setting
- **Description & Evidence:** `backend/src/app.ts` does not register `@fastify/helmet` or `trustProxy` (behind reverse proxies `@fastify/rate-limit` would throttle the proxy IP rather than real client IPs), and `backend/src/config.ts` permits `CORS_ORIGINS=*` without rejecting wildcard in `NODE_ENV=production`.
- **Likelihood:** Medium | **Impact:** High | **Priority:** **P1**
- **Blocker Classification:** **Public Production Blocker**; granted a **Controlled Single-User Prototype Exception** strictly for local/single-operator QA environments configured with explicit localhost `CORS_ORIGINS`.
- **Mitigation:** Document test findings in Step 4.2E (`TC-SEC-02`) and schedule hardening (`@fastify/helmet`, configurable `TRUST_PROXY`, reject `CORS_ORIGINS=*` when `NODE_ENV=production`) before Phase 5 public deployment.
- **Required Evidence to Close:** Verified HTTP response headers (`X-Content-Type-Options`, `X-Frame-Options`, strict CORS) and config fail-fast unit tests.

### RISK-011 — Unbounded `page` Query Parameter in `GET /api/analyses`
- **Description & Evidence:** `backend/src/schemas/analysis.schema.ts` (`ListAnalysesQuerySchema.page`) defines `minimum: 1` with no `maximum` cap, and `analysis-persistence.service.ts` (`assertPositiveInt`) passes `(page - 1) * pageSize` to Prisma `skip`. Very large values (e.g., `page=999999999999`) can cause oversized PostgreSQL `OFFSET` scans or integer cast failures.
- **Likelihood:** Medium | **Impact:** Medium | **Priority:** **P2**
- **Blocker Classification:** **Step-Specific Blocker** (`Step 4.2E` must characterize behavior via `TC-SEC-05A`); **Public Production Blocker** unless capped (`TC-SEC-05B` passes) or explicitly waived. *(Does not block Steps `4.2A`–`4.2D`.)*
- **Mitigation:** Run **current-defect characterization `TC-SEC-05A`** in Step 4.2E against Postgres (never counting it as a passing feature test), propose an approved upper limit in `ListAnalysesQuerySchema.page`, then verify **`TC-SEC-05B`** post-fix acceptance.
- **Required Evidence to Close:** Passing `TC-SEC-05B` asserting `400 VALIDATION_ERROR` (or bounded execution) with `0` `500`/`503` DB crashes.

### RISK-012 — Unhandled Clipboard API Errors
- **Description & Evidence:** `frontend/src/components/analyze/AnalysisResults.tsx:38` and `frontend/src/app/ideas/page.tsx:49` directly `await navigator.clipboard.writeText(...)` with no `try/catch` or `navigator.clipboard` capability check. In insecure HTTP origins or permission-denied browsers, clicking copy triggers an unhandled promise rejection.
- **Likelihood:** Medium | **Impact:** Low | **Priority:** **P2**
- **Blocker Classification:** **Non-Blocking Defect** for Steps `4.2A`–`4.2E` prototype evaluation (tracked in Step `4.2C` triage; fix recommended prior to release).
- **Mitigation:** Characterize via **`TC-FE-05A`** in Step 4.2C (explicitly labeled defect characterization, NOT passing feature behavior), then implement guarded `navigator?.clipboard?.writeText` with graceful fallback and pass **`TC-FE-05B`** if remediation is approved.
- **Required Evidence to Close:** Passing **`TC-FE-05B`** showing zero unhandled rejections when `navigator.clipboard` fails or is absent.

### RISK-013 — History Card Keyboard Accessibility & Detail View Regenerate Gap
- **Description & Evidence:**
  1. `frontend/src/components/history/AnalysisList.tsx:163-170` binds card selection `onClick` to a `<div ...>` element with no `role="button"`, `tabIndex={0}`, or keyboard `Enter`/`Space` handler, preventing keyboard-only navigation to analysis details.
  2. `frontend/src/app/history/page.tsx:218` renders `<AnalysisResults result={detail} />` without `onRegenerate`, whereas `/analyze` provides `Re-run Analysis`.
- **Likelihood:** Medium | **Impact:** Medium | **Priority:** **P2**
- **Blocker Classification:** **Non-Blocking Defect** for prototype QA evaluation (tracked in Step `4.2C` triage; accessibility fix strongly recommended before QA sign-off closure unless waived).
- **Mitigation:** Characterize via **`TC-FE-10A`** in Step 4.2C (do NOT report as passing accessibility compliance), obtain approval to fix semantic keyboard activation (`TC-FE-10B`), and confirm intended `onRegenerate` scope on `/history`.
- **Required Evidence to Close:** Passing **`TC-FE-10B`** (`userEvent.tab()` + `{Enter}`) on `AnalysisList`.

### RISK-014 — Minor Documentation Drift (`frontend/README.md` & `frontend/.env.example`)
- **Description & Evidence:** `frontend/README.md` (`lines 125–190`) retains pre-monorepo architecture descriptions below updated Getting Started steps; `frontend/.env.example:10–21` still comments `DATABASE_URL`, `REDIS_URL`, and `ML_SERVICE_URL` which belong to backend/planned future services rather than the Next.js frontend.
- **Likelihood:** Low | **Impact:** Low | **Priority:** **P3**
- **Blocker Classification:** **Non-Blocker** (documentation cleanup debt).
- **Mitigation:** Reconcile `frontend/README.md` and `frontend/.env.example` during final Phase 4 documentation polish so new contributors avoid misconfiguring env vars.
- **Required Evidence to Close:** Updated `frontend/README.md` and `frontend/.env.example` reviewed against actual workspace tree and runtime env loader.
