# Phase 4 Execution Plan — Testing, Hardening Verification & QA Sign-Off

- **Phase:** Phase 4 — Implementation Verification, Integration Testing & QA
- **Current Baseline:** Branch `feature/phase-3-stabilization` @ `af82357`
**Execution Principle:** Work in small, independently verifiable increments. Stop at each **Approval Gate** for human review and explicit authorization before moving to the next step. Never stage, commit, merge, or deploy unapproved changes.

---

## Execution Roadmap Overview

```text
[Step 4.1: QA Plan (DONE — docs/qa/*.md)]
       │  ──► Gate 1: Review & Approve QA Plan
       ▼
[Step 4.2A: Live PostgreSQL 16 Migrations & Real-DB Integration Suite]
       │  ──► Gate 2: Review Postgres Migration & Integration Evidence
       ▼
[Step 4.2B: Fresh npm audit Triage & GitHub Actions CI Workflow]
       │  ──► Gate 3: Review CI Workflow & Audit Disposition
       ▼
[Step 4.2C: Frontend React Component Suite (RTL) & UX Bug Triage]
       │  ──► Gate 4: Review Component Coverage & Prioritized UI Fixes
       ▼
[Step 4.2D: Playwright E2E Browser Suite]
       │  ──► Gate 5: Review Full-Stack E2E Report
       ▼
[Step 4.2E: Non-Destructive Security, Reliability & Provisional Perf Verification]
       │  ──► Final Phase 4 Sign-Off Gate (Prototype Readiness vs Production Blockers)
```

---

## Step-by-Step Execution Sequence

### Step 4.1 — Planning & Traceability (Current Step — Complete)
- **Status:** Completed in this turn (planning only).
- **Deliverables:** `docs/qa/TEST_STRATEGY.md`, `docs/qa/TEST_CASES.md`, `docs/qa/REQUIREMENTS_TRACEABILITY.md`, `docs/qa/RISK_REGISTER.md`, `docs/qa/TEST_ENVIRONMENT.md`, `docs/qa/PHASE_4_EXECUTION_PLAN.md`.
- **Gate 1 (STOP):** Present plan and workspace status to owner; await approval before Step 4.2A.

---

### Step 4.2A — Live PostgreSQL 16 Migrations & Real-DB Integration Tests
- **Goal:** Eliminate the #1 technical risk (`RISK-001`, `RISK-002` — QA Sign-Off, Public Production, and Step-Specific Blockers before E2E) by verifying both Prisma migrations (`0001`, `0002`) and all persistence/HTTP routes across isolated, dedicated ephemeral `postgres:16-alpine` environments.
- **Entry Criteria:** Approval of Step 4.1 plan; Docker Engine available locally.
- **Pre-Flight & Teardown Invariant (Applies Independently to Every Step 4.2A Environment):**
  Each environment below MUST provision its own dedicated ephemeral `postgres:16-alpine` container and unique run-ID-labeled Docker volume (`qa.run=<run-id>`), connect via `127.0.0.1:<published_host_port>`, independently pass complete pre-flight verification (`docker inspect` container ID/label + `127.0.0.1:<published_host_port> -> 5432/tcp` mapping, `docker volume inspect` volume name + matching `qa.run` label, and SQL `inet_server_port() === 5432` + `current_database() === 'virality_checker_test'` — aborting immediately on failure), and end with ownership-verified teardown removing **only** that individual run's container and volume (aborting cleanup if ownership is uncertain).
- **Authorized Actions:**
  1. **`TC-DB-01` Run (Separate Clean Migration Deployment Environment):** Provision a dedicated ephemeral container + unique run-ID-labeled volume (`qa.run=<run-id-db01>`), pass all pre-flight checks, start with a clean empty database, execute `prisma migrate deploy` to verify migrations `0001` and `0002` + post-migration column/index state, and immediately perform ownership-verified teardown of `<run-id-db01>` resources.
  2. **`TC-DB-02` Run (Separate Clean Baseline Upgrade Rehearsal Environment):** Provision a **second, separate** dedicated ephemeral container + unique run-ID-labeled volume (`qa.run=<run-id-db02>`), pass all pre-flight checks, start with a separate clean database, apply `0001_baseline_analyses/migration.sql` directly, verify complete baseline schema parity (all 26 columns, PK, 5 indexes) and seeded row counts + exact values **before** running `prisma migrate resolve --applied 0001_baseline_analyses`, deploy `0002`, compare post-migration row counts + every historical metric and follower count, and immediately perform ownership-verified teardown of `<run-id-db02>` resources.
  3. **`TC-DB-03`–`TC-DB-07` Integration Suite Run (Separate Dedicated Integration Environment):** Provision a **third, separate** dedicated ephemeral container + unique run-ID-labeled volume (`qa.run=<run-id-integ>`) — never retaining or reusing `TC-DB-01` or `TC-DB-02` database state (both prior environments are already torn down). Independently pass all pre-flight checks, deploy `0001` + `0002` cleanly, add and run the live-PostgreSQL backend integration suite (`backend/tests/integration-postgres.test.ts` + dedicated `npm run test:integration` script cleanly separated from mocked `npm run test:backend`) implementing `TC-DB-03` through `TC-DB-07` (with per-test `TRUNCATE TABLE analyses RESTART IDENTITY` inside `<run-id-integ>` only, bounded Prisma pool recovery on the same Fastify/`PrismaClient` instance, timeout observation, and separate independent test instances for invalid credentials / nonexistent DB failure), and finish with ownership-verified teardown of `<run-id-integ>` resources.
- **Scope Exclusions:** Do **not** alter Prisma schema columns, scoring math, or frontend code; do **not** share containers or leftover database state across `TC-DB-01`, `TC-DB-02`, and `TC-DB-03`–`TC-DB-07`; do **not** target any developer/shared database or delete unowned Docker resources.
- **Exit Criteria & Evidence:** Passing test logs for `TC-DB-01`..`TC-DB-07` across their respective verified environments with zero skipped assertions; confirmed full `0001` schema check & 100% row/metric preservation across `0001 -> 0002`; three separate pre-flight and ownership-verified teardown logs; `git status` & diff review.
- **Gate 2 (STOP):** Report results and pause for human approval before Step 4.2B.

---

### Step 4.2B — Fresh Dependency Security Audit & CI Workflow
- **Goal:** Establish repeatable automated verification (`RISK-004`, `RISK-006`) and replace stale audit numbers with verified current CVE data (`RISK-005`).
- **Entry Criteria:** Approval after Step 4.2A.
- **Authorized Actions:**
  1. Execute a fresh read-only `npm audit --json` across the workspace lockfile (`TC-SEC-06`); classify production (`dependencies`) vs tooling (`devDependencies`) advisories without running unapproved `npm audit fix` changes.
  2. Add `.github/workflows/ci.yml` executing on Ubuntu + PostgreSQL 16 service container: `npm ci` -> `npm run prisma:generate` -> `npm run build:shared` -> `npm run typecheck` -> `npm run lint` -> `npm test` -> `npm run test:integration` -> `npm run build`.
- **Scope Exclusions:** Do **not** upgrade dependency versions or edit lockfiles unless separately approved after reviewing the fresh `npm audit` report.
- **Exit Criteria & Evidence:** Fresh `npm audit` triage report; valid CI workflow running the full root sequence cleanly.
- **Gate 3 (STOP):** Await human review of CI workflow and any recommended security/dependency patches before Step 4.2C.

---

### Step 4.2C — Frontend Component Tests (`RTL`) & UX Defect Triage
- **Goal:** Close the 0% UI component test gap (`RISK-008` — QA Sign-Off Blocker).
- **Entry Criteria:** Approval after Step 4.2B; explicit approval if adding `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, and `jsdom` to `frontend/devDependencies` (via root workspace install rules).
- **Authorized Actions:**
  1. Configure `jsdom` component test support alongside existing Node/Vitest utility tests.
  2. Implement implementation-verifying RTL tests (`TC-FE-01`–`TC-FE-04`, `TC-FE-06`–`TC-FE-09`, `TC-FE-11`–`TC-FE-12`) plus React inert text rendering check for `TC-SEC-04`.
  3. Implement **defect-characterization tests** separately for `RISK-012` (`TC-FE-05A`) and `RISK-013` (`TC-FE-10A`). Clearly report characterization results as bug reproduction evidence only (**never** as passing feature tests); execute **`TC-FE-05B` / `TC-FE-10B`** post-fix acceptance only after targeted UI fixes are separately approved.
- **Exit Criteria & Evidence:** Passing implementation component suite alongside existing 13 utility tests; transparent disposition/remediation plan for `RISK-012` & `RISK-013`.
- **Gate 4 (STOP):** Pause for human review of component coverage and UI defect triage before Step 4.2D.

---

### Step 4.2D — Playwright End-to-End Browser Suite
- **Goal:** Verify full browser -> Next.js -> Fastify -> PostgreSQL journeys (`RISK-003` — QA Sign-Off Blocker).
- **Entry Criteria:** Approval after Step 4.2C; approval to install `@playwright/test` + Chromium browser binaries.
- **Authorized Actions:**
  1. Provision a dedicated ephemeral `postgres:16-alpine` container + run-ID-labeled unique Docker volume (`virality_checker_e2e`) with `127.0.0.1:<published_host_port>` `DATABASE_URL`, pre-flight port (`5432/tcp` mapping & internal `inet_server_port() === 5432`), container/volume `qa.run` label & DB identity verification (abort if uncertain), and ownership-verified run-scoped teardown (`TEST_ENVIRONMENT.md` Section 3).
  2. Implement `TC-E2E-01` through `TC-E2E-07`.
  3. Explicitly mark `TC-E2E-FUT-01` (Auth/multi-user isolation) as documented future/blocked scope.
- **Scope Exclusions:** Do **not** fake backend endpoints or stub away PostgreSQL in E2E success paths (only mock/stop backend intentionally for `TC-E2E-06` outage test).
- **Exit Criteria & Evidence:** 7/7 E2E journeys passing on desktop & mobile viewports with zero unexpected console/page errors or hydration mismatches.
- **Gate 5 (STOP):** Present E2E artifacts/traces and test results for approval before Step 4.2E.

---

### Step 4.2E — Non-Destructive Security, Reliability & Provisional Performance Verification
- **Goal:** Verify Fastify API boundaries, redaction, CORS/rate-limit behavior, SQL parameterization, unbounded `page` characterization, and provisional latency benchmarks, then produce the final Phase 4 QA Sign-Off Report.
- **Entry Criteria:** Approval after Step 4.2D.
- **Authorized Actions:**
  1. Implement/run non-destructive security & negative checks (`TC-API-03`, `TC-SEC-01` through `TC-SEC-04`, `TC-UNIT-06`), including SQL integrity & unescaped JSON round-trip paired with React inert text rendering (`TC-SEC-04`).
  2. Run **current-defect characterization `TC-SEC-05A`** probing `GET /api/analyses?page=999999999999` against Postgres (`RISK-011` — do NOT report as passing feature behavior); submit targeted upper-cap recommendation (`ListAnalysesQuerySchema.page`) and verify **`TC-SEC-05B`** post-fix acceptance if approved.
  3. Run local non-destructive latency sampling (`TC-PERF-01`..`TC-PERF-03`) against 1,000 synthetic rows in a verified ephemeral `virality_checker_test` container and report actual `p50`/`p95` numbers compared to provisional targets.
  4. Compile final Phase 4 QA Sign-Off Summary cleanly separating confirmed passing behavior from characterized defects and prototype exceptions.
- **Exit Criteria & Evidence:** All new regression tests passing; actual latency metrics recorded cleanly (never fabricated); run-scoped DB teardown verified; explicit Go/No-Go checklist completed.

---

## Final Phase 4 Go / No-Go Release Readiness Criteria

| Readiness Tier | Decision Rule |
|---|---|
| **Single-User Prototype QA Sign-Off** *(Controlled Single-User Prototype Exception)* | Allowed **only if** all **QA Sign-Off Blockers** (`RISK-001`–`004`, `RISK-008`) and **Step-Specific Blockers** (`RISK-005` triage, `RISK-006` CI check) are closed cleanly, zero defect-characterization tests are misreported as passing feature coverage, every Prototype/Mock banner is verified accurate, and **`RISK-009` / `RISK-010`** carry an explicit **Controlled Single-User Prototype Exception** prohibiting public or multi-user hosting. |
| **Public / Multi-User Production Launch** | **NO-GO (PUBLIC PRODUCTION BLOCKED)** regardless of Phase 4 prototype pass until Phase 5+ resolves every **Public Production Blocker**: `RISK-009` (Authentication, `User` model, ownership isolation), `RISK-010` (`@fastify/helmet`, `trustProxy`, strict production CORS, distributed rate-limit store), any runtime high/critical `RISK-005` CVEs, and bounded pagination `RISK-011`. |
