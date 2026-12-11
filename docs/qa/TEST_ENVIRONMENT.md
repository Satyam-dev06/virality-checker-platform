# Test Environment Plan — Virality Checker Platform

- **Phase:** Phase 4 — Step 1 (Planning Only)
- **Target Branch:** `feature/phase-3-stabilization` (`af82357`)
**Workspace Constraints Referenced:** Root `package.json`, `backend/docker-compose.yml`, `backend/.env.example`, `frontend/.env.example`

---

## 1. Environment Matrix

| Environment | Purpose | Runtime / OS | Database | Network / External Services | Status |
|---|---|---|---|---|---|
| **Env 1: Local Development** | Daily engineering, manual UI exploratory checks | Windows 11 / macOS / Linux outside OneDrive sync roots (`C:\dev\virality-checker-platform`), Node `^20.9.0 \|\| >=22.0.0`, npm `>=10.0.0` | Docker `postgres:16-alpine` (`backend/docker-compose.yml`) | Localhost only (`:3000` Next.js, `:4000` Fastify, `:5432` or dedicated port) | Active (manual) |
| **Env 2: Automated Unit / FakeDb** | Fast pure unit + in-process API verification | Node workspace Vitest (`shared`, `frontend`, `backend`) | **None** (`FakeDb` + `disablePersistence: true`) | Zero external network required (`fetch` mocked in `stabilization.test.ts`) | Active (`109` tests) |
| **Env 3: Live PostgreSQL Integration** | Real Prisma Client, SQL migrations `0001`/`0002`, `BIGINT` storage & `$transaction` tests | Node Vitest sequential (`--pool=forks --poolOptions.forks.singleFork`) | **Dedicated ephemeral** `postgres:16-alpine` container + **unique run-labeled Docker volume** (`virality_checker_test`) | `127.0.0.1:<published_host_port>` -> container `5432` | Planned (`Step 4.2A`) |
| **Env 4: Browser E2E (Playwright)** | Real Chromium verification of Analyzer, History, Settings, Prototype disclaimers | Built Next.js (`next start`) + built Fastify (`node dist/server.js`) + Chromium headless | **Dedicated ephemeral** `postgres:16-alpine` container + **unique run-labeled Docker volume** (`virality_checker_e2e`) | Loopback HTTP (`127.0.0.1:3000` -> `127.0.0.1:4000`, `127.0.0.1:<published_host_port>` DB) | Planned (`Step 4.2D`) |
| **Env 5: Automated CI** | Repeatable gate on every push/PR | GitHub Actions `ubuntu-latest`, Node `22.x` + npm cache | GitHub Actions `postgres:16-alpine` service container | Isolated CI runner network | Planned (`Step 4.2B`) |

---

## 2. Workstation & Dependency Prerequisites

1. **Non-OneDrive Directory Rule:** On Windows, clone and execute outside OneDrive sync folders (e.g., `C:\dev\virality-checker-platform`) to avoid cloud file-locking / reparse-point errors during Next.js and Vitest runs (`INITIAL_REQUIREMENTS.md` NFR-5).
2. **Prisma Client Generation under npm 11:**
   Because npm 11's default script policy (`allow-scripts`) skips `@prisma/client` postinstall hooks during clean installs, **every fresh clone or CI runner MUST follow this exact bootstrap sequence**:
   ```powershell
   npm ci
   npm run prisma:generate
   npm run build:shared
   ```
   Root scripts (`typecheck:backend`, `build:backend`, `test:backend`, `dev:backend`) also explicitly invoke `build:shared` and `prisma:generate` prior to executing backend commands.

---

## 3. Isolated PostgreSQL Test Database & Data Safety Protocol

> [!CAUTION]
> **NEVER** point integration tests, migration rehearsals, E2E runners, `prisma migrate reset`, or seed scripts at a developer's primary database, `backend/docker-compose.yml` dev volumes, shared staging instances, or any production database.

### Isolation Safeguards (Fail-Closed)
1. **Dedicated Ephemeral Container & Run-Labeled Unique Volume Per Test Run:**
   - Every live PostgreSQL test run (Tier B2 integration, baseline upgrade rehearsal `TC-DB-02`, and Playwright E2E) MUST assign a unique run identifier (`<run-id>`), create a **unique Docker volume labeled with that run ID** (`docker volume create --label qa.run=<run-id> <run_volume_name>`), and launch a **new, dedicated ephemeral `postgres:16-alpine` container** (`--name virality-qa-<run-id>`, `--label qa.run=<run-id>`, `-p 127.0.0.1:<published_host_port>:5432`) mounting `<run_volume_name>` at `/var/lib/postgresql/data`.
   - `DATABASE_URL` MUST use host `127.0.0.1` and the unique published host port (`postgresql://<test_user>:<test_pass>@127.0.0.1:<published_host_port>/<expected_db>`).
   - Never reuse a running local dev container or existing persistent volume, even for baseline-migration rehearsals (`TC-DB-02`); legacy `0001` DB states must be created cleanly inside the run's ephemeral container.
2. **Pre-Flight Port, Container, Volume & Database Verification (Mandatory Gate Before Any SQL or Migration):**
   Before running `prisma migrate`, `TRUNCATE`, seed SQL, or destructive SQL, the test harness / operator MUST verify all of the following:
   - **Host-to-Container Port & Container Identity (`docker inspect`):** Inspect the run-owned container (`<run_container_id>`) to verify its exact container ID/name, `qa.run=<run-id>` label, attached `<run_volume_name>` mount, and exact published port mapping (`127.0.0.1:<published_host_port>` -> container port `5432/tcp`).
   - **Volume Identity (`docker volume inspect`):** Confirm `<run_volume_name>` exists with matching `qa.run=<run-id>` label.
   - **PostgreSQL Internal Port & Exact Database Name (`SELECT inet_server_port(), current_database();`):** Execute the SQL identity query over `DATABASE_URL` (`127.0.0.1:<published_host_port>`) and verify:
     1. `inet_server_port()` matches PostgreSQL's **internal container listening port** (normally `5432`) — do **not** compare `inet_server_port()` against `<published_host_port>`.
     2. `current_database()` matches the exact expected isolated database name (`virality_checker_test` for Step 4.2A / 4.2E integration, or `virality_checker_e2e` for Step 4.2D E2E).
3. **Abort Immediately on Uncertain Identity:**
   - If `DATABASE_URL` does not target `127.0.0.1:<published_host_port>`, `docker inspect` / `docker volume inspect` fails to verify exact ID/name/label/port-mapping (`127.0.0.1:<published_host_port> -> 5432/tcp`), `inet_server_port()` disagrees with PostgreSQL's internal listening port (`5432`), `current_database()` is not the exact expected test DB name, or any identity check is uncertain, **ABORT immediately** with a non-zero exit code before running any migration or destructive SQL.
4. **Ownership-Verified Run-Scoped Cleanup Only:**
   - Record `<run-id>`, exact container ID/name, and unique volume name at creation time.
   - Immediately before teardown, verify **both** container identity (`docker inspect` container ID/name + `qa.run=<run-id>`) and volume ownership (`docker volume inspect` exact volume name + matching `qa.run=<run-id>` label). **Abort cleanup immediately without removing any container or volume if ownership is uncertain or mismatched.**
   - Only when ownership is confirmed, remove **only** the exact container and exact volume created by the current run (`docker rm -f <run_container_id>` followed by `docker volume rm <run_volume_name>`).
   - **Strictly prohibited:** running broad pruning (`docker system prune`, `docker volume prune`), stopping/removing `backend/docker-compose.yml` containers/volumes, or deleting unowned Docker resources.
   - Between individual CRUD/integration test cases inside the dedicated `TC-DB-03`–`TC-DB-07` ephemeral environment, reset only `analyses` via `TRUNCATE TABLE analyses RESTART IDENTITY` inside `beforeEach`/`afterEach` (never altering schemas during CRUD cases). `TC-DB-01`, `TC-DB-02`, and `TC-DB-03`–`TC-DB-07` MUST each provision and tear down their own separate dedicated ephemeral container and run-labeled volume — never reuse `TC-DB-01` or `TC-DB-02`'s database state for subsequent tests.

---

## 4. Environment Variable Matrix (Redacted / Secret-Safe)

Never commit real `.env` files, passwords, or production connection strings. Use test-only placeholders in test runners:

| Variable | Workspace | Required For | Test / CI Safe Configuration Pattern | Notes |
|---|---|---|---|---|
| `DATABASE_URL` | `backend` | Runtime server, Prisma generate/migrate, Postgres tests | `postgresql://<test_user>:<test_pass>@127.0.0.1:<published_host_port>/virality_checker_test` | Dummy URL (`postgresql://user:pass@localhost:5432/db`) suffices for offline `prisma validate` & `prisma generate`; live DB tests require `127.0.0.1` + unique published host port mapped to container `5432`. |
| `PORT` | `backend` | Fastify HTTP bind | `4000` (or ephemeral `4001` in E2E isolation) | Default `4000` in `config.ts`. |
| `HOST` | `backend` | Fastify bind address | `127.0.0.1` | Loopback preferred in automated local tests. |
| `NODE_ENV` | `backend` / `frontend` | Build/runtime behavior | `test` (Vitest) or `production` (E2E parity check) | Note `config.ts` CORS & log defaults. |
| `CORS_ORIGINS` | `backend` | Browser CORS validation | `http://localhost:3000,http://127.0.0.1:3000` | Explicit origin list required for E2E & `TC-SEC-02`. |
| `BODY_LIMIT_BYTES` | `backend` | Payload cap enforcement | `65536` | Enforces `413 PAYLOAD_TOO_LARGE`. |
| `RATE_LIMIT_MAX` | `backend` | Throttling protection | `100` default; override to `3` in `TC-SEC-01` | Override low only in isolated rate-limit test instance. |
| `RATE_LIMIT_WINDOW_MS` | `backend` | Rate-limit sliding window | `60000` | `1 minute`. |
| `LOG_LEVEL` | `backend` | Structured logging | `info` (runtime) / `silent` (unit) | Capture stream in `TC-SEC-03` to inspect header redaction. |
| `NEXT_PUBLIC_API_URL` | `frontend` | Browser client -> Fastify base URL | `http://127.0.0.1:4000` (matching E2E backend port) | Build-time inlined by Next.js if changed before `next build`. |

### Configuration Hygiene Note (`frontend/.env.example`)
`frontend/.env.example:10-21` currently lists commented/unused `DATABASE_URL`, `REDIS_URL`, and `ML_SERVICE_URL` placeholders alongside `NEXT_PUBLIC_API_URL`. Frontend tests and CI runners **do not** consume DB, Redis, or ML variables; only `NEXT_PUBLIC_API_URL` is read by `frontend/src/lib/api.ts`.

---

## 5. Seed & Fixture Data Strategy

| Data Set | Usage | Contents | Privacy / Realism |
|---|---|---|---|
| **Baseline Valid Content Fixture** | `TC-UNIT-01`, `TC-DB-03`, `TC-E2E-01` | Valid `title` (4–200 chars), `description` (15–5000 chars), `youtube-shorts` / `instagram-reels` / `linkedin` / `x`, category from 13 supported slugs, non-PII audience string, synthetic hashtags. | 100% synthetic; zero PII. |
| **BigInt Numeric Boundary Fixture** | `TC-UNIT-03..05`, `TC-DB-03..04`, `TC-E2E-02` | `creatorFollowerCount`: `0`, `1000`, `2_000_000_000`; Historical: `0`, `2_147_483_647` (`INT4_MAX`), `5_000_000_000`, `1_000_000_000_000` (`MAX`), plus invalid `MAX + 1` & unsafe JS ints. | Tests exact Postgres `INTEGER` vs `BIGINT` parity and JSON number conversion. |
| **15-Row History Corpus** | `TC-DB-05`, `TC-E2E-05` | Deterministic set spanning all 4 platforms, multiple categories, distinct timestamps and scores (`25..92`), unique search tokens. | Exercises multi-page `pageSize=10`, sort ties, and `ILIKE` search reliably. |
| **1,000-Row Synthetic Volume Corpus** | `TC-PERF-02` | Programmatic insert of 1,000 non-PII `Analysis` records in isolated test DB only. | Validates provisional pagination/query latency before Phase 4 sign-off. |
| **Legacy `0001` Pre-Migration Fixture** | `TC-DB-02` | SQL schema created from `0001_baseline_analyses/migration.sql` containing `INT4` values (`0`, `1500000`, `2147483647`, `NULL`). | Proves `migrate resolve` + `0002` widening preserves rows cleanly. |
