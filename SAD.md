# System Architecture Document (SAD) — Virality Checker Platform

**SDLC Phase:** Phase 2 — System Analysis & Design  
**Version:** 1.0 (Proposed Target Architecture)  
**Date:** 2026-12-09  
**Baseline Reference:** `CODEBASE_AUDIT.md`, `PROJECT_OVERVIEW.md`, `INITIAL_REQUIREMENTS.md` (Commit `a59beae`)

---

## 1. System Overview

The **Virality Checker Platform** is a modular full-stack web platform for evaluating content, product launches, startup concepts, marketing campaigns, and emerging trends before and during publication.

### Planned Platform Modules
1. **Content Analyzer** *(Existing live slice — to be extended)*: Evaluates social-media posts/scripts across six factors (`hookStrength`, `audienceRelevance`, `novelty`, `shareability`, `emotionalAppeal`, `trendAlignment`) and qualitative feedback.
2. **Product Virality Predictor** *(Planned)*: Evaluates physical/digital product launches on shareability, visual/demo hookability, word-of-mouth triggers, price-to-value framing, and channel fit.
3. **Idea Generator** *(Currently client mock — moving to backend + persistence)*: Generates structured content ideas with hooks, formats, rationales, and CTAs; supports promoting an idea into the Content Analyzer.
4. **Trend Analyzer** *(Currently client mock — moving to backend + cached authorized APIs)*: Tracks emerging topics, velocity/growth indicators, audience relevance, and competition estimates with strict source labeling.
5. **Startup Analyzer** *(Currently client mock — moving to backend + persistence)*: Evaluates early-stage startup concepts on problem clarity, audience fit, differentiation, social sharing potential, and content marketing opportunities—explicitly separated from business viability.
6. **Campaign Simulator** *(Planned)*: Simulates multi-post / multi-channel campaign scenarios using budget, cadence, channel mix, and audience assumptions to produce bounded statistical outcome ranges (`p10`/`p50`/`p90`), sensitivity drivers, and risk notes.
7. **Analysis History & Dashboard** *(History live; Dashboard currently mock)*: Unified search, filter, sort, pagination, detail inspection, deletion, and live portfolio aggregations.
8. **User Authentication & Account Management** *(Planned)*: Registration, login, session/token lifecycle, profile management, and per-user data isolation (`userId` ownership).

### Scoring & Output Paradigm Taxonomy (Mandatory Transparency Rule)

Every output returned by the platform **must** carry explicit provenance metadata (`scoringMethod`, `isPrototype`, and `modelVersion` or `sourceType`) distinguishing five distinct computational paradigms:

| Paradigm | `scoringMethod` | Modules Using It | What It Actually Represents |
|---|---|---|---|
| **Rule-Based Heuristic Scoring** | `heuristic` | Content Analyzer (baseline), Product Predictor (v1), Startup Analyzer (v1), Idea ranker | Deterministic, hand-tuned weighted rules over text & metadata (`0–100` relative index). Not empirically calibrated. |
| **Statistical Estimates** | `statistical` | Trend Analyzer growth/velocity, Dashboard benchmarks, Engagement-rate ratios | Descriptive/parametric calculations derived from historical or sourced metrics (e.g., engagement rate, z-score, percentiles). |
| **Machine-Learning Predictions** | `ml_prediction` | Content Analyzer (ML Stage 5), Product Predictor (future) | Outputs from a versioned, evaluated model (e.g., XGBoost + embeddings) trained on documented datasets, including confidence bounds. |
| **Generative AI Insights** | `generative_ai` | Idea Generator (optional LLM mode), Qualitative hook/variation rewriting | LLM-synthesized creative copy and suggestions; explicitly labeled as AI-assisted suggestions, not predictive truth. |
| **Simulation Results** | `simulation` | Campaign Simulator | Scenario projections (Monte Carlo / parametric sensitivity runs) conditioned on user-supplied assumptions (`p10`/`p50`/`p90` ranges). |

> **Core Invariant:** The platform **never** represents an estimated virality score, AI insight, or simulation projection as a guaranteed probability of real-world success or virality.

---

## 2. Architecture Principles

1. **Modular Monolith First, Service Extraction Only Where Justified:** Keep the TypeScript business API (Auth, Content, Products, Startups, Ideas, Trends, Campaigns, History, Dashboard) in one well-structured Fastify application. Isolate only the Python ML/statistical compute workload in a separate FastAPI service because its runtime ecosystem (PyTorch/Sentence Transformers, XGBoost, scikit-learn, Pandas) differs fundamentally from Node.js.
2. **Single Source of Truth for Shared Domain Logic:** Eliminate the fragile `backend/src/shared/scoring.ts -> ../../../frontend/src/lib/scoring` relative import by extracting shared types, platform/category constants, validation bounds, and fallback heuristics into an internal workspace package (`packages/shared`).
3. **Graceful Degradation Without Silent Fake Fallbacks:**
   - If PostgreSQL is unavailable, the API returns `503 SERVICE_UNAVAILABLE` and the UI displays an actionable error with retry—never silently substituting demo data (preserving the existing design in `frontend/src/lib/api.ts`).
   - If the Python ML service is unavailable or disabled, `AnalysisService` falls back explicitly to the deterministic heuristic engine and marks `scoringMethod: 'heuristic'` and `isPrototype: true` in the response metadata.
4. **Thin Routes, Pure Services, Narrow Repository Interfaces:** Preserve the existing Phase 4 `DbClient` dependency-injection pattern (`backend/src/db/prisma.ts`) so business logic and persistence remain testable both in-memory (`FakeDb`) and against live PostgreSQL.
5. **Security & Privacy by Default:** All user-owned records require authenticated ownership (`userId`), secrets never cross into `NEXT_PUBLIC_*` variables or client bundles, and logs redact sensitive headers and tokens.

---

## 3. Component & Shared-Package Architecture

### 3.1 Recommended Monorepo Layout

Currently, `backend/tsconfig.json` sets `"rootDir": ".."` so `tsc` can compile `../frontend/src/lib/scoring.ts` and `../frontend/src/types/index.ts`. That couples backend builds to the `frontend/` directory layout and breaks isolated Docker builds.

**Recommended Target Structure (npm Workspaces):**

```text
virality-checker-platform/
├── package.json                  # npm workspaces root ("packages/*", "frontend", "backend")
├── packages/
│   └── shared/                   # @virality/shared (pure TypeScript, zero DOM/Node-only deps)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── types/            # Shared domain interfaces (Content, Product, Startup, Campaign, User)
│           ├── constants/        # PLATFORMS, CONTENT_CATEGORIES, TARGET_AUDIENCES, limits
│           ├── validation/       # Unified field constraints (single source for UI + TypeBox/API)
│           └── scoring/          # Heuristic scoring engine & fallback evaluators
├── frontend/                     # Next.js 15 App Router UI (depends on @virality/shared)
├── backend/                      # Fastify 5 REST API + Prisma ORM (depends on @virality/shared)
└── ml-service/                   # Python 3.11+ FastAPI service (deployed independently)
```

**Why this matters:**
- Reconciles validation mismatches (e.g., `AnalysisForm.tsx` `minLength: 5`/`20` vs `scoring.ts` & `analysis.schema.ts` `4`/`15`).
- Allows `backend/` and `frontend/` to build cleanly inside separate Docker containers (`packages/shared` + target app) without copying `frontend/src` into `backend/`.
- Guarantees UI and API fallback heuristics remain identical.

### 3.2 Backend Internal Module Layout (`backend/src/`)

Each planned feature becomes a cohesive vertical module following the existing `routes -> schemas -> services -> persistence/repositories` pattern:

```text
backend/src/
├── app.ts                        # Fastify factory (plugins, error handler, module registration)
├── server.ts                     # Process lifecycle & graceful shutdown
├── config.ts                     # Fail-fast env validation
├── plugins/
│   ├── auth.plugin.ts            # JWT cookie/header verification & request.user decoration
│   ├── security.plugin.ts        # @fastify/helmet, CORS, rate-limit, trustProxy
│   └── cache.plugin.ts           # Optional Redis client wrapper (no-op/in-memory when disabled)
├── db/
│   └── prisma.ts                 # DbClient interface + PrismaClient singleton
├── clients/
│   ├── ml.client.ts              # Typed HTTP client to Python FastAPI ml-service (timeout + circuit breaker)
│   ├── llm.client.ts             # Optional server-side GenAI adapter (Ideas / Hook rewriting)
│   └── trend-provider.client.ts  # Adapter for authorized external trend APIs
└── modules/
    ├── health/                   # GET /api/health (DB + optional ML/Redis probes)
    ├── auth/                     # Register, login, logout, refresh, me
    ├── analysis/                 # Content Analyzer + History + Dashboard Summary
    ├── product/                  # Product Virality Predictor + history
    ├── startup/                  # Startup Analyzer + history
    ├── ideas/                    # Idea Generator + saved ideas
    ├── trends/                   # Trend Intelligence (cached/sourced + mock disclosure)
    └── campaigns/                # Campaign CRUD + Simulation engine
```

---

## 4. Frontend Architecture (`frontend/src/`)

- **Framework:** Next.js 15 App Router (`reactStrictMode: true`), React 19, TypeScript strict mode, Tailwind CSS.
- **Routing & Modules:**
  - `/` — **Dashboard**: Live aggregated stats, `PlatformBreakdownChart`, `ScoreDistributionChart`, clickable recent analyses, and top trends fetched via `/api/dashboard/summary` and `/api/trends`.
  - `/analyze` — **Content Analyzer**: Form aligned with `@virality/shared` validation, optional collapsible `historicalEngagement` fields, `AnalysisResults` with working `onRegenerate` action and scoring paradigm badge (`Heuristic` vs `ML`).
  - `/products` — **Product Virality Predictor**: Dedicated form and breakdown for product launches.
  - `/ideas` — **Idea Generator**: Calls `POST /api/ideas/generate`, lists saved ideas, and provides one-click "Analyze this Idea" deep-link to `/analyze`.
  - `/trends` — **Trend Intelligence**: Fetches `GET /api/trends` with `useEffect`, displays source attribution (`mock_demo` vs `external_api`), growth/competition, and "Generate Ideas" action.
  - `/startup` — **Startup Analyzer**: Calls `POST /api/startup/analyze`, persists results, and views past startup evaluations.
  - `/campaigns` — **Campaign Simulator**: Configure multi-post campaign parameters, run simulations (`POST /api/campaigns/:id/simulate`), and visualize `p10`/`p50`/`p90` outcome bands with Recharts.
  - `/history` — **Analysis History**: Unified/tabbed history across Content, Product, and Startup analyses (server-side search, filter, sort, pagination, detail view, delete).
  - `/settings` — **Account & System Diagnostics**: Profile/password controls, API health status (`checkApiHealth()`), and transparency documentation.
  - `/login`, `/register` — **Authentication Pages**: Form validation, redirect handling, protected-route middleware/guard.
- **API Client (`src/lib/api.ts`):**
  - Centralize `requestEnvelope()` across **all** endpoints (currently `analyzeContent` duplicates fetch/error parsing instead of sharing `requestEnvelope`).
  - Send `credentials: 'include'` for HTTP-only auth cookies, handle `401` token refresh once before redirecting to `/login`.

---

## 5. AI / ML & Simulation Service Architecture

- **Runtime:** Python 3.11+, FastAPI, Pydantic v2, NumPy, Pandas, scikit-learn, XGBoost, Hugging Face `sentence-transformers`.
- **Service Isolation:** Deployed as `ml-service/` over internal HTTP (`ML_SERVICE_URL`), authenticated via an internal shared service secret (`X-Service-Token`) when not on a private VPC.
- **Responsibilities:**
  - `POST /v1/predict/content` — Feature extraction, text embedding, XGBoost regression/classification, factor attribution, confidence intervals.
  - `POST /v1/predict/product` — Product-launch scoring model (when trained; heuristic/statistical until dataset exists).
  - `POST /v1/simulate/campaign` — Parametric / Monte Carlo campaign reach and engagement simulation returning `p10`, `p50`, `p90` distributions and sensitivity drivers.
  - `GET /v1/health` — Model artifact readiness, loaded `modelVersion`, and schema compatibility check.
- **Backend Integration Policy:**
  - Fastify `MlClient` enforces a strict timeout (e.g., `2500ms`) and lightweight circuit breaker (e.g., open for `30s` after `5` consecutive failures).
  - On failure or when `ML_ENABLED=false`, Fastify transparently falls back to `@virality/shared` heuristics and logs a structured warning (`scoringMethod: 'heuristic'`, `fallbackUsed: true`).
  - Generative AI (for `/ideas` creative hooks/variations) runs behind a server-side `LlmClient` adapter (`OPENAI_API_KEY` / `GOOGLE_API_KEY` strictly server-side in `backend/.env`), falling back to deterministic templates if unconfigured.

---

## 6. External Integrations

| Integration | Consumer | Purpose | Boundary & Safeguards |
|---|---|---|---|
| **PostgreSQL 16** | `backend` (Prisma) | System of record for users, analyses, ideas, campaigns, predictions | Private network; parameterized Prisma queries; migrations only |
| **Redis** *(Optional / Stage-gated)* | `backend` | Distributed rate-limit store, trend cache, dashboard summary cache | Introduced when running >1 API instance or external trend APIs; graceful bypass if disabled |
| **ML Service (FastAPI)** | `backend` (`MlClient`) | ML inference & Monte Carlo campaign simulation | Internal HTTP + timeout + fallback to heuristics |
| **Authorized Trend APIs** *(Future)* | `backend` (`TrendProviderClient`) | Live trend signals (e.g., YouTube Data API, Google Trends, Reddit) | Server-side API keys only; cached with TTL; no unauthorized scraping |
| **LLM Provider** *(Optional)* | `backend` (`LlmClient`) | Creative idea/hook generation | Server-side keys only; prompt sanitization; explicit `generative_ai` label |

---

## 7. Data Flow (Summary)

1. **Authenticated Request:** Browser (`Next.js`) sends JSON + HTTP-only JWT cookie to Fastify.
2. **Validation & Auth:** `auth.plugin` verifies JWT -> `userId`; Fastify TypeBox validates payload (`400` on invalid input, `413` on >64 KB body).
3. **Orchestration:** Service layer invokes `MlClient` (or `@virality/shared` heuristic fallback / `CampaignSimulator`).
4. **Persistence:** Repository writes to PostgreSQL via Prisma scoped to `userId` and records a `PredictionLog` entry when ML/statistical inference ran.
5. **Response:** Fastify returns standardized `{ success: true, data, meta: { apiVersion, scoringMethod, isPrototype, modelVersion?, notice, generatedAt } }`.

---

## 8. Security Architecture

- **Authentication:** Password hashing with **Argon2id** (or Node `crypto.scrypt` if avoiding native bindings); short-lived JWT access token (`15m`) + rotating opaque refresh token (`7d`) stored hashed in DB (`refresh_tokens`), delivered in `HttpOnly`, `Secure` (prod), `SameSite=Lax` cookies.
- **Authorization:** Every read/list/delete endpoint filters `WHERE user_id = request.user.id` (IDOR prevention: accessing another user's UUID returns `404` or `403` consistently).
- **HTTP Hardening:** Register `@fastify/helmet` (CSP/HSTS/nosniff), disallow `CORS_ORIGINS=*` when `NODE_ENV=production` in `config.ts`, configure `trustProxy` accurately behind reverse proxies so rate-limiting keys by real client IP.
- **Rate Limiting:** Tiered limits—strict on `/api/auth/login` and `/api/auth/register` (e.g., `10 req/min/IP`), moderate on compute/AI endpoints (`30 req/min/user`), standard on reads (`100 req/min`), exempt on `/api/health`.
- **Secrets Management:** Remove unused DB/Redis placeholders from `frontend/.env.local`; keep all DB, JWT, ML, and third-party API keys strictly in `backend` / `ml-service` environment secrets.

---

## 9. Scalability & Performance Strategy

- **Justified Infrastructure Only:** Do **not** deploy Redis or separate microservices until triggered by real needs:
  - *Single-instance dev/MVP:* PostgreSQL + Fastify in-memory rate limit + Next.js.
  - *Multi-instance API or live external Trend APIs:* Add Redis (`REDIS_URL`) for shared rate-limit counters and `GET /api/trends` + `GET /api/dashboard/summary` caching.
- **Database Performance:** Composite indexes on `(user_id, created_at DESC)`, `(user_id, platform, created_at DESC)`, `(user_id, overall_score DESC)`; enforce `pageSize <= 100` and `$transaction([count, findMany])`.
- **Dashboard Aggregation:** Move dashboard stats to SQL `COUNT`/`AVG`/`GROUP BY` in `GET /api/dashboard/summary` rather than fetching full analysis rows to the browser.
- **Compute Offloading:** Keep Node.js event loop non-blocking by delegating heavy embeddings/XGBoost/Monte Carlo runs to `ml-service` asynchronously over HTTP.

---

## 10. Error Handling, Logging & Observability

- **Envelope Standard:** Preserve the existing Phase 3–4 envelopes:
  - Success: `{ success: true, data, meta }`
  - Failure: `{ success: false, error: { code, message, details? }, meta: { apiVersion, requestId } }`
- **Error Mapping:** TypeBox validation -> `400 VALIDATION_ERROR`; auth missing/invalid -> `401 UNAUTHORIZED`; forbidden -> `403 FORBIDDEN`; missing resource -> `404 NOT_FOUND`; payload > limit -> `413 PAYLOAD_TOO_LARGE`; throttled -> `429 RATE_LIMIT_EXCEEDED`; Prisma/DB outage -> `503 SERVICE_UNAVAILABLE`; unhandled -> `500 INTERNAL_ERROR` (logged with stack trace internally, never returned).
- **Logging:** Structured JSON via Pino (`backend/src/app.ts`) with `genReqId` correlation IDs (`X-Request-Id` header), redacting `authorization`, `cookie`, `x-api-key`, `x-service-token`, and password fields.
- **Health Checks:** `GET /api/health` reports `database: 'up' | 'down'`, plus optional `mlService: 'up' | 'down' | 'disabled'` and `redis: 'up' | 'down' | 'disabled'` without exposing connection strings.
