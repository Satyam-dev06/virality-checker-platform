# Database Design — Virality Checker Platform

**SDLC Phase:** Phase 2 — System Analysis & Design  
**Database Engine:** PostgreSQL 16 (`postgres:16-alpine`)  
**ORM:** Prisma (`@prisma/client` / `prisma`)  
**Baseline Schema:** `backend/prisma/schema.prisma` (`analyses` table)

---

## 1. Design Philosophy & Justification

1. **Preserve Phase 4 `analyses` Design:** Keep the hybrid scalar + `Json` + `String[]` pattern in `analyses` (`factor_scores` as `Json` and opaque qualitative feedback lists as `String[]`). Normalizing 6 factor scores and 6 feedback lists into 7 child tables adds join overhead with zero query benefit because they are always read/written atomically.
2. **Add Tables Only for Distinct Domain Entities:** Introduce new tables strictly where entities have independent lifecycles, schemas, or query patterns (`users`, `refresh_tokens`, `product_analyses`, `startup_analyses`, `generated_ideas`, `trend_topics`, `campaigns`, `campaign_simulations`, `prediction_logs`).
3. **Explicit Provenance & Scoring Transparency:** Every scored or generated entity stores its `scoring_method` / `generation_method` and `is_prototype` flag so heuristic, statistical, ML, AI, and simulation outputs are never conflated in storage.

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "owns"
    users ||--o{ analyses : "creates"
    users ||--o{ product_analyses : "creates"
    users ||--o{ startup_analyses : "creates"
    users ||--o{ generated_ideas : "creates"
    users ||--o{ campaigns : "owns"

    generated_ideas ||--o| analyses : "promoted_to"
    campaigns ||--o{ campaign_simulations : "runs"
    analyses ||--o{ prediction_logs : "logged_for"
    product_analyses ||--o{ prediction_logs : "logged_for"

    users {
        uuid id PK
        string email UK
        string password_hash
        string display_name
        string role
        string status
        timestamptz created_at
        timestamptz updated_at
    }

    refresh_tokens {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }

    analyses {
        uuid id PK
        uuid user_id FK
        string title
        text description
        string platform
        string category
        string target_audience
        string_arr hashtags
        int creator_follower_count
        bigint historical_views
        bigint historical_likes
        bigint historical_comments
        bigint historical_shares
        float overall_score
        string potential_level
        jsonb factor_scores
        string_arr strengths
        string_arr weaknesses
        string_arr improvements
        string_arr alternative_hooks
        string_arr content_variations
        string_arr platform_suggestions
        string scoring_method
        string model_version
        jsonb confidence_interval
        boolean is_prototype
        boolean historical_data_used
        timestamptz created_at
        timestamptz updated_at
    }

    product_analyses {
        uuid id PK
        uuid user_id FK
        string product_name
        string category
        string price_tier
        text value_proposition
        string target_market
        string_arr launch_channels
        float overall_score
        string potential_level
        jsonb factor_scores
        string_arr strengths
        string_arr weaknesses
        string_arr launch_hooks
        string scoring_method
        string model_version
        boolean is_prototype
        timestamptz created_at
        timestamptz updated_at
    }

    startup_analyses {
        uuid id PK
        uuid user_id FK
        string startup_name
        text problem_statement
        text product_description
        string target_market
        string usp
        string business_category
        float problem_clarity
        float target_audience_score
        float differentiation
        float social_sharing_potential
        float content_marketing_opportunities
        string_arr strengths
        string_arr weaknesses
        string_arr risks
        string_arr launch_strategies
        string scoring_method
        boolean is_prototype
        timestamptz created_at
        timestamptz updated_at
    }

    generated_ideas {
        uuid id PK
        uuid user_id FK
        uuid batch_id
        uuid promoted_analysis_id FK
        string niche
        string target_audience
        string platform
        string title
        text hook
        string format
        text reason
        text call_to_action
        float estimated_score
        string generation_method
        boolean is_prototype
        timestamptz created_at
    }

    trend_topics {
        uuid id PK
        string slug UK
        string name
        string category
        float growth_rate
        float audience_relevance
        string competition
        string_arr related_content_ideas
        string_arr opportunities
        string source_type
        string source_name
        boolean is_mock_data
        timestamptz fetched_at
        timestamptz expires_at
    }

    campaigns {
        uuid id PK
        uuid user_id FK
        string name
        text objective
        string_arr platforms
        string target_audience
        float budget_usd
        int duration_days
        int posts_per_week
        jsonb baseline_assumptions
        timestamptz created_at
        timestamptz updated_at
    }

    campaign_simulations {
        uuid id PK
        uuid campaign_id FK
        jsonb input_parameters
        float estimated_reach_p10
        float estimated_reach_p50
        float estimated_reach_p90
        float estimated_engagement_p50
        float virality_amplification_factor
        jsonb sensitivity_drivers
        string_arr risk_notes
        string simulation_method
        boolean is_simulation
        timestamptz created_at
    }

    prediction_logs {
        uuid id PK
        string entity_type
        uuid analysis_id FK
        uuid product_analysis_id FK
        string scoring_method
        string model_name
        string model_version
        jsonb feature_summary
        float predicted_score
        jsonb confidence_interval
        jsonb actual_outcome_metrics
        int latency_ms
        boolean fallback_used
        timestamptz created_at
    }
```

---

## 3. Detailed Table Specifications

### 3.1 `users` (Authentication & Account Management)
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK, `default(uuid())` | Immutable user identifier |
| `email` | `VARCHAR(255)` | `UNIQUE`, `NOT NULL` | Normalized lowercase email |
| `password_hash` | `TEXT` | `NOT NULL` | Argon2id / scrypt hash; never returned by API |
| `display_name` | `VARCHAR(120)` | `NOT NULL` | Shown in UI |
| `role` | `VARCHAR(32)` | `NOT NULL`, default `'user'` | `'user' | 'admin'` |
| `status` | `VARCHAR(32)` | `NOT NULL`, default `'active'` | `'active' | 'disabled'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `default(now())` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL`, `@updatedAt` | |

### 3.2 `refresh_tokens` (Session Security)
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `UUID` | PK | |
| `user_id` | `UUID` | FK -> `users(id) ON DELETE CASCADE`, `NOT NULL` | Enables instant session revocation on password change or logout-all |
| `token_hash` | `VARCHAR(128)` | `UNIQUE`, `NOT NULL` | SHA-256 hash of opaque refresh token |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | E.g., +7 days |
| `revoked_at` | `TIMESTAMPTZ` | Nullable | Set on rotation or logout |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, `default(now())` | |

### 3.3 `analyses` (Existing Table + Additive Phase 2 Extensions)
- **Existing columns preserved verbatim** from `backend/prisma/schema.prisma`: `id`, `title`, `description`, `platform`, `category`, `target_audience`, `hashtags`, `creator_follower_count`, `historical_views`, `historical_likes`, `historical_comments`, `historical_shares`, `overall_score`, `potential_level`, `factor_scores`, `strengths`, `weaknesses`, `improvements`, `alternative_hooks`, `content_variations`, `platform_suggestions`, `is_prototype`, `historical_data_used`, `user_id`, `created_at`, `updated_at`.
- **Historical engagement types & API contract:**
  - `historicalViews` (`historical_views`), `historicalLikes` (`historical_likes`), `historicalComments` (`historical_comments`), and `historicalShares` (`historical_shares`) use **PostgreSQL `BIGINT`** / **Prisma `BigInt?`** (widened from `INTEGER` via `0002_widen_historical_engagement_bigint`).
  - **Public API contract & bounds:** Accepted values for each field are limited to `0–1,000,000,000,000` (`1e12`), well within JavaScript's `Number.MAX_SAFE_INTEGER` (`9,007,199,254,740,991`). The public JSON API and frontend types continue to use JavaScript `number`s rather than exposing `bigint`, with safe `bigint <-> number` conversion enforced at the persistence boundary (`analysis-persistence.service.ts`).
- **Planned additive changes:**
  - `user_id`: Add FK -> `users(id) ON DELETE CASCADE` once auth is deployed and existing prototype rows are assigned/migrated.
  - `scoring_method` (`VARCHAR(32)`, default `'heuristic'`): `'heuristic' | 'statistical' | 'ml_prediction'`.
  - `model_version` (`VARCHAR(64)`, nullable): e.g., `'heuristic-v1'` or `'xgb-content-v1.0.0'`.
  - `confidence_interval` (`JSONB`, nullable): `{ lower: number, upper: number, confidenceLevel: number }` for ML predictions.

### 3.4 `product_analyses` (Product Virality Predictor)
- **Purpose:** Stores evaluations of product launches without overloading content-specific columns (`hashtags`, `alternative_hooks` for posts).
- **Columns:** `id` (PK), `user_id` (FK -> `users.id ON DELETE CASCADE`), `product_name` (`VARCHAR(200)`), `category` (`VARCHAR(100)`), `price_tier` (`VARCHAR(32)`), `value_proposition` (`TEXT`), `target_market` (`VARCHAR(200)`), `launch_channels` (`TEXT[]`), `overall_score` (`DOUBLE PRECISION`), `potential_level` (`VARCHAR(16)`), `factor_scores` (`JSONB`: demoability, wordOfMouth, visualAppeal, novelty, audienceFit, urgency), `strengths` (`TEXT[]`), `weaknesses` (`TEXT[]`), `launch_hooks` (`TEXT[]`), `scoring_method` (`VARCHAR(32)`), `model_version` (`VARCHAR(64)`), `is_prototype` (`BOOLEAN`), `created_at`, `updated_at`.

### 3.5 `startup_analyses` (Startup Analyzer)
- **Purpose:** Persists `/startup` evaluations currently stored only in React state.
- **Columns:** Mirrors `StartupAnalysis` in `frontend/src/types/index.ts` plus `user_id` (FK -> `users.id ON DELETE CASCADE`), `scoring_method` (`VARCHAR(32)`, default `'heuristic'`), `is_prototype` (`BOOLEAN`, default `true`), `created_at`, `updated_at`.

### 3.6 `generated_ideas` (Idea Generator)
- **Purpose:** Persists ideas produced by `/ideas` (`batch_id` groups the 10-idea generation batch) and optionally links an idea promoted into Content Analyzer (`promoted_analysis_id` FK -> `analyses.id ON DELETE SET NULL`).
- **Columns:** `id` (PK), `user_id` (FK -> `users.id ON DELETE CASCADE`), `batch_id` (`UUID`), `promoted_analysis_id` (`UUID?` FK), `niche`, `target_audience`, `platform`, `title`, `hook`, `format`, `reason`, `call_to_action`, `estimated_score`, `generation_method` (`'template_heuristic' | 'generative_ai'`), `is_prototype`, `created_at`.

### 3.7 `trend_topics` (Trend Analyzer)
- **Purpose:** Stores normalized trend topics fetched from authorized external APIs or labeled demo seeds, avoiding live third-party calls on every page load.
- **Columns:** `id` (PK), `slug` (`VARCHAR(150) UNIQUE`), `name`, `category`, `growth_rate`, `audience_relevance`, `competition` (`'low' | 'medium' | 'high'`), `related_content_ideas` (`TEXT[]`), `opportunities` (`TEXT[]`), `source_type` (`'mock_demo' | 'external_api'`), `source_name` (`VARCHAR(100)`), `is_mock_data` (`BOOLEAN`), `fetched_at` (`TIMESTAMPTZ`), `expires_at` (`TIMESTAMPTZ`).

### 3.8 `campaigns` & `campaign_simulations` (Campaign Simulator)
- **`campaigns`:** Reusable campaign definitions (`user_id` FK, `name`, `objective`, `platforms TEXT[]`, `target_audience`, `budget_usd`, `duration_days`, `posts_per_week`, `baseline_assumptions JSONB`, timestamps).
- **`campaign_simulations`:** Immutable simulation run snapshots (`campaign_id` FK -> `campaigns.id ON DELETE CASCADE`, `input_parameters JSONB`, `estimated_reach_p10`, `estimated_reach_p50`, `estimated_reach_p90`, `estimated_engagement_p50`, `virality_amplification_factor`, `sensitivity_drivers JSONB`, `risk_notes TEXT[]`, `simulation_method` (`'parametric_statistical' | 'monte_carlo'`), `is_simulation BOOLEAN DEFAULT true`, `created_at`).

### 3.9 `prediction_logs` (ML Observability & Retraining Feedback Loop)
- **Purpose:** Records inference latency, fallback usage, feature summaries, model versions, and optional post-publish ground-truth outcomes (`actual_outcome_metrics JSONB`) for Stage 4/5 evaluation and drift monitoring.
- **Justification:** Separating telemetry/feedback logs from user-facing `analyses` prevents `analyses` rows from bloating and enables model-quality queries without locking user history tables.

---

## 4. Indexing Strategy & Constraints

### Indexes
- `users`: unique index on `email`.
- `refresh_tokens`: unique index on `token_hash`; composite `(user_id, expires_at)`.
- `analyses` (updated for multi-tenancy):
  - `(user_id, created_at DESC)` — primary history listing
  - `(user_id, overall_score DESC)` — top-score sorting
  - `(user_id, platform, created_at DESC)` — platform filter
  - `(user_id, category, created_at DESC)` — category filter
  - Optional future `GIN` trigram index (`pg_trgm`) on `title` and `description` if `ILIKE` search latency degrades above ~100k rows.
- `product_analyses` & `startup_analyses`: `(user_id, created_at DESC)`.
- `generated_ideas`: `(user_id, batch_id, created_at DESC)`.
- `trend_topics`: `(category, expires_at DESC)`, `(source_type, fetched_at DESC)`.
- `campaigns`: `(user_id, created_at DESC)`; `campaign_simulations`: `(campaign_id, created_at DESC)`.
- `prediction_logs`: `(model_version, created_at DESC)`, `(analysis_id)`.

### Integrity Constraints
- Score bounds (`0 <= score <= 100`) enforced via TypeBox/service validation and PostgreSQL `CHECK` constraints in SQL migrations (`overall_score >= 0 AND overall_score <= 100`).
- Enum-like string columns (`potential_level`, `scoring_method`, `competition`, `role`) constrained at API schema + SQL `CHECK` constraints (avoiding brittle Postgres `ENUM` alter-type locks).
- `ON DELETE CASCADE` on `user_id` foreign keys ensures user account deletion cleanly purges owned records; `ON DELETE SET NULL` on `generated_ideas.promoted_analysis_id` preserves ideas if an analysis is deleted.

---

## 5. Data Retention & Privacy Considerations

- **User-Initiated Deletion:** Users can delete individual analyses/campaigns (`DELETE`) or their entire account (cascading all personal analyses, tokens, ideas, and campaigns).
- **Refresh Tokens:** Purge expired/revoked `refresh_tokens` older than 30 days via a scheduled cleanup job.
- **Prediction Logs:** Anonymize or drop `prediction_logs` beyond 180 days (or unlink `analysis_id` via `ON DELETE SET NULL` if retained purely as de-identified aggregate telemetry—only with explicit user consent).
- **Trend Cache:** Replace or expire `trend_topics` past `expires_at` so stale mock or external trends are never served silently.

---

## 6. Migration Strategy (Zero-Drift Transition)

Because `backend/prisma/` currently has **no `migrations/` directory**:
1. **Baseline Migration (`0001_baseline_analyses`):** Generate an initial SQL migration matching the existing `analyses` table (`prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`) and mark it applied in existing local DBs via `prisma migrate resolve --applied`.
2. **Additive Auth Migration (`0002_add_users_and_tokens`):** Create `users` and `refresh_tokens`. Keep `analyses.user_id` nullable during rollout.
3. **Ownership Backfill & FK Enforcement (`0003_enforce_analysis_user_fk`):** Assign legacy unowned rows to a system/migration account (or archive them), add foreign-key constraint on `analyses.user_id`, and add `scoring_method`, `model_version`, `confidence_interval`.
4. **Feature Module Migrations (`0004+`):** Add `product_analyses`, `startup_analyses`, `generated_ideas`, `trend_topics`, `campaigns`, `campaign_simulations`, and `prediction_logs` in small, reversible migrations tested against Docker PostgreSQL in CI (`prisma migrate deploy`).
