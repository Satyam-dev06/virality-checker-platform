# API Specification — Virality Checker Platform

**SDLC Phase:** Phase 2 — System Analysis & Design  
**Protocol:** HTTP/1.1+ JSON over REST  
**Base URL (Dev):** `http://localhost:4000`

---

## 1. Conventions, Envelopes & Versioning

### Response Envelopes (Preserved from Phases 3–4)
- **Success:**
  ```json
  {
    "success": true,
    "data": {},
    "meta": {
      "apiVersion": "1.0.0",
      "scoringMethod": "heuristic",
      "isPrototype": true,
      "modelVersion": "heuristic-v1",
      "notice": "This result is a heuristic prototype estimate...",
      "generatedAt": "2026-12-09T12:00:00.000Z"
    }
  }
  ```
- **Error:**
  ```json
  {
    "success": false,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Request validation failed. Please check the highlighted fields and try again.",
      "details": [{ "field": "title", "message": "must NOT have fewer than 4 characters" }]
    },
    "meta": { "apiVersion": "1.0.0", "requestId": "req-..." }
  }
  ```

### Standard Error Codes
`VALIDATION_ERROR` (`400`), `INVALID_JSON` (`400`), `UNAUTHORIZED` (`401`), `FORBIDDEN` (`403`), `NOT_FOUND` (`404`), `CONFLICT` (`409`), `PAYLOAD_TOO_LARGE` (`413`), `RATE_LIMIT_EXCEEDED` (`429`), `INTERNAL_ERROR` (`500`), `SERVICE_UNAVAILABLE` (`503`).

### API Versioning Strategy
- **Backward Compatibility:** Keep existing `/api/health`, `/api/analyze`, `/api/analyses`, and `/api/analyses/:id` paths active so the existing frontend and tests do not break.
- **Additive Prefixing:** Register all routes under `/api/v1/...` alongside `/api/...` (or route aliases) starting in Phase 3+, exposing `apiVersion` in `meta` and `GET /api/health`. Breaking contract changes in the future will increment `/api/v2/...` with deprecation headers on `/api/v1/...`.

---

## 2. Endpoint Inventory

### 2.1 Health & Diagnostics (Public)
| Method | Path | Auth | Rate Limit | Purpose |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | Exempt | Service liveness, `apiVersion`, uptime, `database` (`up`\|`down`\|`unknown`), and planned `mlService` / `redis` status (`200` or `503` if DB down). |

### 2.2 Authentication & Account Management
| Method | Path | Auth | Rate Limit Tier | Purpose |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Strict (`10/min/IP`) | Create user account (`email`, `password` >= 8 chars, `displayName`); sets auth cookies (`201`). |
| `POST` | `/api/auth/login` | Public | Strict (`10/min/IP`) | Authenticate email + password; issues access JWT + refresh cookie (`200`). |
| `POST` | `/api/auth/refresh` | Refresh Cookie | Strict (`20/min/IP`) | Rotate refresh token and issue new access JWT (`200`). |
| `POST` | `/api/auth/logout` | Authenticated | Standard | Revoke current refresh token and clear cookies (`200`). |
| `GET` | `/api/auth/me` | Authenticated | Standard | Return current user profile (`id`, `email`, `displayName`, `role`). |
| `PATCH` | `/api/auth/me` | Authenticated | Standard | Update `displayName` or change password (requires `currentPassword`). |

### 2.3 Content Virality Analyzer & History (Preserved + Extended)
| Method | Path | Auth | Rate Limit Tier | Status |
|---|---|---|---|---|
| `POST` | `/api/analyze` | Authenticated *(Public in Phase 4 prototype; scoped once Auth ships)* | Compute (`30/min`) | **Existing** — Validates, scores (ML or heuristic fallback), persists, returns `200`. |
| `GET` | `/api/analyses` | Authenticated *(user-scoped)* | Standard (`100/min`) | **Existing** — Paginated list with search, filter, sort. |
| `GET` | `/api/analyses/:id` | Authenticated *(owner-scoped)* | Standard (`100/min`) | **Existing** — Single analysis by UUID (`400` malformed UUID, `404` missing/unowned). |
| `DELETE` | `/api/analyses/:id` | Authenticated *(owner-scoped)* | Standard (`100/min`) | **Existing** — Delete analysis by UUID. |
| `GET` | `/api/dashboard/summary` | Authenticated *(user-scoped)* | Standard (`100/min`) | **Planned** — SQL-aggregated KPIs (`totalAnalyses`, `averageScore`, `highPotentialCount`, `distribution`, `platformBreakdown`, `recentAnalyses`). |

#### `POST /api/analyze` Contract (Aligned Validation Rules)
- **Request Body (`AnalyzeBodySchema`):**
  - `title`: string, `4..200` chars (UI `AnalysisForm.tsx` must align from `5` -> `4`)
  - `description`: string, `15..5000` chars (UI `AnalysisForm.tsx` must align from `20..2000` -> `15..5000`)
  - `platform`: enum `['instagram-reels', 'youtube-shorts', 'linkedin', 'x']`
  - `category`: enum of 13 `SUPPORTED_CATEGORIES`
  - `targetAudience`: string, `1..200` chars
  - `hashtags`: optional string (`<= 500`) or `string[]` (`<= 30` items, each `1..100`)
  - `creatorFollowerCount`: optional integer `0..2_000_000_000`
  - `historicalEngagement`: optional `{ views?, likes?, comments?, shares? }` (each integer `0..1_000_000_000_000`)
- **Response `data`:** Preserves all existing `AnalysisResultSchema` fields + **additive** `historicalEngagement` (when stored) and `scoringMethod` (`'heuristic' | 'ml_prediction'`), `modelVersion`, `confidenceInterval?`.

#### `GET /api/analyses` Pagination, Filtering & Sorting (Preserved)
- Query params:
  - `page` (integer >= 1, default `1`)
  - `pageSize` (integer `1..100`, default `20`)
  - `search` (string `<= 200`, case-insensitive `title`/`description` substring)
  - `platform` (`SUPPORTED_PLATFORMS` enum)
  - `category` (`SUPPORTED_CATEGORIES` enum)
  - `sortBy`: `'createdAt' | 'overallScore'` (default `'createdAt'`)
  - `sortOrder`: `'asc' | 'desc'` (default `'desc'`)

### 2.4 Product Virality Predictor (Planned)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/products/analyze` | Authenticated | Evaluate product launch (`productName`, `category`, `priceTier`, `valueProposition`, `targetMarket`, `launchChannels[]`); persists to `product_analyses`. |
| `GET` | `/api/products/analyses` | Authenticated | Paginated list (same query contract as `/api/analyses`). |
| `GET` | `/api/products/analyses/:id` | Authenticated | Single product analysis detail. |
| `DELETE` | `/api/products/analyses/:id` | Authenticated | Delete product analysis. |

### 2.5 Idea Generator (Planned)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/ideas/generate` | Authenticated | Generate 10 ideas (`niche`, `targetAudience`, `platform`, optional `mode: 'template' | 'ai'`), persists batch to `generated_ideas`, returns `batchId` + items with `generationMethod`. |
| `GET` | `/api/ideas` | Authenticated | List user's saved ideas/batches with pagination & platform filter. |
| `DELETE` | `/api/ideas/:id` | Authenticated | Delete a saved idea. |

### 2.6 Trend Analyzer (Planned)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/trends` | Authenticated *(or Public read)* | Return trend topics filtered by `search`, `category`, `competition`; every item includes `sourceType` (`'mock_demo' | 'external_api'`), `sourceName`, `isMockData`, `fetchedAt`. |
| `POST` | `/api/trends/refresh` | Authenticated (Admin/Rate-limited `5/hr`) | Trigger authorized external trend ingestion and refresh cache. |

### 2.7 Startup Analyzer (Planned)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/startup/analyze` | Authenticated | Validate (`startupName`, `problemStatement`, `productDescription`, `targetMarket`, `usp?`, `businessCategory`), score, persist to `startup_analyses`. |
| `GET` | `/api/startup/analyses` | Authenticated | Paginated history of startup analyses. |
| `GET` | `/api/startup/analyses/:id` | Authenticated | Single startup analysis detail. |
| `DELETE` | `/api/startup/analyses/:id` | Authenticated | Delete startup analysis. |

### 2.8 Campaign Simulator (Planned)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/campaigns` | Authenticated | Create campaign baseline (`name`, `objective`, `platforms[]`, `targetAudience`, `budgetUsd`, `durationDays`, `postsPerWeek`, `baselineAssumptions`). |
| `GET` | `/api/campaigns` | Authenticated | Paginated list of user's campaigns. |
| `GET` | `/api/campaigns/:id` | Authenticated | Get campaign details + latest simulations. |
| `DELETE` | `/api/campaigns/:id` | Authenticated | Delete campaign and cascaded simulations. |
| `POST` | `/api/campaigns/:id/simulate` | Authenticated | Run simulation with optional overrides (`budgetUsd`, `postsPerWeek`, `hookQualityScore`, `iterations`); returns `{ estimatedReach: { p10, p50, p90 }, estimatedEngagementP50, viralityAmplificationFactor, sensitivityDrivers, riskNotes, simulationMethod, isSimulation: true }`. |

---

## 3. Rate Limiting & Body Size Policy

- **Global Request Body Limit:** `65536` bytes (`64 KB`, configurable via `BODY_LIMIT_BYTES`).
- **Rate Limiting (`@fastify/rate-limit`):**
  - Global default: `100` requests / `60s` per user (when authenticated) or real client IP (`trustProxy` configured).
  - Auth endpoints (`/api/auth/login`, `/api/auth/register`): `10` requests / `60s` per IP.
  - Compute / AI / Simulation endpoints (`/api/analyze`, `/api/ideas/generate`, `/api/campaigns/:id/simulate`): `30` requests / `60s` per user.
  - Health endpoint (`/api/health`): exempt (`rateLimit: false`).
  - Backed by Redis store only when horizontal scaling (>1 API instance) is deployed; in-memory store for single-node dev/MVP.
