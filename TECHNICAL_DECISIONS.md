# Technical Decisions (ADRs) — Virality Checker Platform

**SDLC Phase:** Phase 2 — System Analysis & Design  
**Date:** 2026-12-09

---

## ADR-001: Shared Workspace Package (`@virality/shared`) vs. Cross-Directory Imports

- **Context:** Currently, `backend/src/shared/scoring.ts` imports `../../../frontend/src/lib/scoring` and `../../../frontend/src/types`, and `backend/tsconfig.json` sets `"rootDir": ".."`. Meanwhile, `AnalysisForm.tsx` and `analysis.schema.ts` have drifted in `title`/`description` length validation.
- **Options Considered:**
  1. Keep relative cross-directory imports (`../../../frontend/...`).
  2. Duplicate types and scoring into `backend/` and `frontend/`.
  3. Extract shared types, constants, validation bounds, and fallback heuristics into `packages/shared` managed via npm workspaces.
- **Decision:** **Option 3 — `@virality/shared` workspace package.**
- **Trade-offs & Rationale:** Eliminates duplicate scoring divergence, fixes independent Docker build contexts (`backend` no longer needs `frontend/src` inside `dist/`), and enforces one validation specification across UI and API. Slight monorepo setup overhead in root `package.json`, well worth the maintainability gain.

---

## ADR-002: Modular Monolith (Fastify) + Dedicated Python ML Service vs. Microservices per Domain

- **Context:** The platform has 8 planned modules (Content, Product, Ideas, Trends, Startup, Campaigns, History, Auth).
- **Options Considered:**
  1. Single Node/TypeScript monolith without Python.
  2. Microservice per domain module (8+ services + message broker).
  3. Fastify modular monolith for all business/CRUD/Auth workflows + one dedicated Python FastAPI service (`ml-service/`) for ML/Monte Carlo compute.
- **Decision:** **Option 3 — Modular Monolith + Python ML Service.**
- **Trade-offs & Rationale:** Splitting CRUD features into 8 microservices would add distributed transactions, network hops, and deployment overhead with zero scale justification. Isolating Python `ml-service/` is justified strictly by runtime compatibility (XGBoost, scikit-learn, `sentence-transformers`, NumPy/Pandas).

---

## ADR-003: Hybrid Scalar + `JSONB` + `String[]` Schema vs. Deeply Normalized Child Tables

- **Context:** Existing Phase 4 `analyses` stores `factor_scores` as `Json` and `strengths`/`weaknesses`/`improvements`/`alternative_hooks`/`content_variations`/`platform_suggestions` as `String[]`.
- **Options Considered:**
  1. Normalize every factor score and feedback list into separate relational child tables.
  2. Preserve the hybrid scalar + `JSONB` + `String[]` model for `analyses`, `product_analyses`, and `campaign_simulations`.
- **Decision:** **Option 2 — Preserve Hybrid Scalar + `JSONB` + `String[]`.**
- **Trade-offs & Rationale:** Queryable/filterable fields (`user_id`, `platform`, `category`, `overall_score`, `created_at`) remain indexed SQL columns, while atomic payloads (`factor_scores`, `sensitivity_drivers`, feedback arrays) avoid multi-table joins. Trade-off is relying on TypeBox/Pydantic validation for `JSONB` shape integrity.

---

## ADR-004: Explicit Provenance Metadata (`scoringMethod` / `isPrototype`) & Heuristic Fallback

- **Context:** Current scores are heuristic rules, while future modules add statistical estimates, ML predictions, generative AI ideas, and campaign simulations.
- **Options Considered:**
  1. Replace heuristics entirely with ML calls and fail hard if ML is down.
  2. Serve a unified score field without distinguishing its source.
  3. Attach mandatory provenance (`scoringMethod`, `isPrototype`, `modelVersion`, `isSimulation`, `sourceType`) on every API response and DB row, with automatic fallback to heuristics when ML is unavailable.
- **Decision:** **Option 3 — Explicit Provenance + Heuristic Fallback.**
- **Trade-offs & Rationale:** Prevents misleading users into treating heuristic or simulated numbers as trained ML probabilities, preserves system availability during ML restarts, and keeps `prediction_logs` auditable (`fallback_used`).

---

## ADR-005: Stage-Gated Redis Adoption vs. Mandatory Day-1 Redis

- **Context:** `REDIS_URL` appears in `frontend/.env.example` and `README.md`, but Redis is not currently provisioned or used.
- **Options Considered:**
  1. Require Redis immediately for all operations.
  2. Omit Redis permanently.
  3. Keep Redis optional behind a cache/rate-limit interface; enable it when deploying multi-instance API replicas or live external Trend APIs.
- **Decision:** **Option 3 — Conditional / Stage-Gated Redis.**
- **Trade-offs & Rationale:** Avoids unnecessary local dev/MVP operational complexity right now while providing a clean seam (`cache.plugin.ts`) for distributed rate limiting (`@fastify/rate-limit`) and external trend caching later.

---

## ADR-006: `HttpOnly` Cookie JWT + Rotating DB Refresh Tokens vs. `localStorage` Bearer Tokens

- **Context:** Phase 5 introduces user authentication (`users` table and `userId` ownership).
- **Options Considered:**
  1. Long-lived JWT stored in browser `localStorage`.
  2. Server-side opaque sessions stored in DB/Redis on every request.
  3. Short-lived JWT access cookie (`15m`) + rotating `HttpOnly` refresh token hashed in `refresh_tokens` (`7d`).
- **Decision:** **Option 3 — `HttpOnly` Cookie JWT + Rotating Refresh Tokens.**
- **Trade-offs & Rationale:** Protects tokens from XSS (unlike `localStorage`), keeps standard API requests fast without DB session lookups per call, and still allows immediate revocation via `refresh_tokens.revoked_at`. Requires `SameSite=Lax` + CORS origin allowlisting (`credentials: true`).

---

## ADR-007: Preserving `/api/*` Endpoints with Additive `/api/v1/*` Aliasing

- **Context:** Existing frontend (`api.ts`) and 53 backend tests call `/api/health`, `/api/analyze`, `/api/analyses`.
- **Options Considered:**
  1. Break existing paths and rename everything to `/api/v1/*`.
  2. Never version endpoints.
  3. Preserve `/api/*` compatibility while exposing `/api/v1/*` aliases for new and evolved endpoints.
- **Decision:** **Option 3 — Preserve `/api/*` + Additive `/api/v1/*`.**
- **Trade-offs & Rationale:** Zero breaking changes to existing verified Phase 3–4 integration while establishing a clean versioning path (`/api/v2/*`) for future breaking contract updates.

---

## ADR-008: Parametric / Monte Carlo Campaign Simulation vs. Deterministic Single-Point Projection

- **Context:** The planned Campaign Simulator estimates reach, engagement, and amplification across channels/budgets.
- **Options Considered:**
  1. Output a single point estimate (`"Expected reach: 50,000"`).
  2. Output bounded percentile ranges (`p10`, `p50`, `p90`), key sensitivity drivers, and explicit assumption risk notes (`isSimulation: true`).
- **Decision:** **Option 2 — Bounded Statistical / Monte Carlo Distributions (`p10`/`p50`/`p90`).**
- **Trade-offs & Rationale:** Single-point forecasts create false precision. Returning percentile bands and sensitivity drivers communicates uncertainty honestly and satisfies the platform rule never to present estimates as guaranteed outcomes.

---

## ADR-009: Workspace Relocation / OneDrive `ReparsePoint` Remediation (Operational)

- **Context:** Phase 1 audit verified that `node_modules` under `OneDrive\Desktop\...` carries `ReparsePoint` attributes, stalling `vitest`, `next lint`, and `next build`.
- **Decision:** Recommend moving active local development clones outside OneDrive-synced directories (e.g., `C:\dev\virality-checker-platform`) before Phase 3 implementation, while CI runs on standard Linux runners.
