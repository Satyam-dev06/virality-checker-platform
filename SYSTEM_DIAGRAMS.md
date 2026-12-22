# System Diagrams — Virality Checker Platform

**SDLC Phase:** Phase 2 — System Analysis & Design  
**Date:** 2026-12-09

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    User["User Browser"] --> NextUI["Frontend: Next.js 15 App Router"]

    subgraph SharedPkg["Shared Workspace Package"]
        Shared["@virality/shared (Types, Validation, Fallback Heuristics)"]
    end

    NextUI -->|Uses client validation and types| Shared
    NextUI -->|"HTTP/JSON + HttpOnly Cookies"| API["Backend: Fastify 5 Modular Monolith"]
    API -->|Uses schemas and heuristic fallback| Shared

    API -->|"Prisma ORM"| Postgres[("PostgreSQL 16")]
    API -->|"Optional Cache & Rate-Limit Store"| Redis[("Redis Cache")]
    API -->|"Internal HTTP + Circuit Breaker"| ML["ML Service: Python FastAPI"]
    API -->|"Server-Side Adapters"| ExtAPIs["Authorized Trend APIs & Optional LLM"]

    ML -->|Loads pinned model bundles| Artifacts[("Model Artifact Registry")]
```

---

## 2. Frontend / Backend Communication

```mermaid
sequenceDiagram
    actor User
    participant UI as "Next.js Client Page"
    participant API_Client as "frontend/src/lib/api.ts"
    participant Fastify as "Fastify 5 API"
    participant Auth as "Auth Plugin"
    participant Service as "Domain Service"
    participant DB as "PostgreSQL"

    User->>UI: Interacts with Analyzer, Dashboard, History, or Campaigns
    UI->>API_Client: Call typed requestEnvelope helper
    API_Client->>Fastify: HTTP request with credentials include
    Fastify->>Auth: Verify JWT Access Cookie

    alt Access token expired
        Auth-->>API_Client: 401 UNAUTHORIZED
        API_Client->>Fastify: POST /api/auth/refresh with Refresh Cookie
        Fastify-->>API_Client: 200 New Access Cookie
        API_Client->>Fastify: Retry original request once
    end

    Fastify->>Fastify: TypeBox Schema Validation
    Fastify->>Service: Execute business logic scoped to userId
    Service->>DB: Parameterized Prisma query
    DB-->>Service: Persisted records or aggregation
    Service-->>Fastify: Result + provenance metadata
    Fastify-->>API_Client: 200 Envelope with success, data, meta
    API_Client-->>UI: Typed data or ApiError (no silent demo fallback)
```

---

## 3. Content Analysis Request Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant Form as "AnalysisForm"
    participant API as "POST /api/analyze"
    participant Svc as "AnalysisService"
    participant ML as "FastAPI ml-service"
    participant Heur as "@virality/shared Heuristic Engine"
    participant DB as "PostgreSQL (analyses & prediction_logs)"

    User->>Form: Submit title, description, platform, category, optional engagement
    Form->>Form: Client pre-validation via @virality/shared
    Form->>API: POST /api/analyze JSON payload
    API->>API: TypeBox validation + rate-limit check

    alt Validation fails
        API-->>Form: 400 VALIDATION_ERROR with field details
    end

    API->>Svc: analyze(validatedInput, userId)

    alt ML_ENABLED is true and circuit closed
        Svc->>ML: POST /v1/predict/content (2500ms timeout)
        alt ML succeeds
            ML-->>Svc: ML score, factors, confidenceInterval, modelVersion
        else ML timeout or 5xx
            Svc->>Heur: Fallback compute heuristics
            Heur-->>Svc: Heuristic score + qualitative feedback (fallbackUsed=true)
        end
    else ML disabled
        Svc->>Heur: Compute deterministic heuristic scores
        Heur-->>Svc: Heuristic score + qualitative feedback
    end

    Svc->>DB: Transaction: insert analyses row + prediction_logs row
    alt DB unavailable
        DB-->>Svc: Prisma error
        Svc-->>API: PersistenceError DATABASE_ERROR
        API-->>Form: 503 SERVICE_UNAVAILABLE (no leaked internals)
    else DB succeeds
        DB-->>Svc: Saved record with UUID & timestamps
        Svc-->>API: AnalysisResult + meta (scoringMethod, isPrototype, notice)
        API-->>Form: 200 OK JSON envelope
    end
```

---

## 4. Authentication Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as "Login / Register Page"
    participant AuthRoute as "Fastify Auth Routes"
    participant Hasher as "Argon2id / scrypt"
    participant DB as "PostgreSQL (users & refresh_tokens)"

    Note over User,DB: Registration Flow
    User->>UI: Enter email, displayName, password
    UI->>AuthRoute: POST /api/auth/register
    AuthRoute->>Hasher: Hash password with per-user salt
    Hasher-->>AuthRoute: passwordHash
    AuthRoute->>DB: Insert user (unique email check)
    alt Email already exists
        DB-->>AuthRoute: Unique constraint P2002
        AuthRoute-->>UI: 409 CONFLICT
    else Created
        AuthRoute->>DB: Store SHA-256 hash of refresh token
        AuthRoute-->>UI: 201 Created + HttpOnly access & refresh cookies
    end

    Note over User,DB: Login & Token Rotation Flow
    User->>UI: Submit email & password
    UI->>AuthRoute: POST /api/auth/login
    AuthRoute->>DB: Lookup user by normalized email
    AuthRoute->>Hasher: Constant-time password verify
    alt Invalid credentials
        AuthRoute-->>UI: 401 UNAUTHORIZED
    else Valid
        AuthRoute->>DB: Insert new refresh_tokens row
        AuthRoute-->>UI: 200 OK + HttpOnly cookies
    end

    Note over User,DB: Logout Flow
    User->>UI: Click Logout
    UI->>AuthRoute: POST /api/auth/logout
    AuthRoute->>DB: Mark refresh token revoked_at = now()
    AuthRoute-->>UI: 200 OK + clear auth cookies
```

---

## 5. Database Relationships

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ analyses : "owns"
    users ||--o{ product_analyses : "owns"
    users ||--o{ startup_analyses : "owns"
    users ||--o{ generated_ideas : "owns"
    users ||--o{ campaigns : "owns"
    generated_ideas ||--o| analyses : "promotes_to"
    campaigns ||--o{ campaign_simulations : "produces"
    analyses ||--o{ prediction_logs : "records"
    product_analyses ||--o{ prediction_logs : "records"

    users {
        uuid id PK
        string email UK
        string role
    }
    analyses {
        uuid id PK
        uuid user_id FK
        string platform
        float overall_score
        string scoring_method
    }
    product_analyses {
        uuid id PK
        uuid user_id FK
        string product_name
        float overall_score
    }
    startup_analyses {
        uuid id PK
        uuid user_id FK
        string startup_name
        float problem_clarity
    }
    generated_ideas {
        uuid id PK
        uuid user_id FK
        uuid batch_id
        uuid promoted_analysis_id FK
    }
    trend_topics {
        uuid id PK
        string slug UK
        string source_type
        boolean is_mock_data
    }
    campaigns {
        uuid id PK
        uuid user_id FK
        float budget_usd
    }
    campaign_simulations {
        uuid id PK
        uuid campaign_id FK
        float estimated_reach_p50
        boolean is_simulation
    }
    prediction_logs {
        uuid id PK
        uuid analysis_id FK
        string model_version
        boolean fallback_used
    }
```

---

## 6. ML Prediction & Retraining Pipeline

```mermaid
flowchart LR
    Sources["Authorized APIs & Opt-In Creator Metrics"] --> Ingest["Ingestion & PII Scrubbing"]
    Ingest --> Store[("Raw & Curated Training Datasets")]
    Store --> Split["Time-Based & Creator-Disjoint Split"]
    Split --> Feats["Preprocessing Pipeline: Text Cleanup, Embeddings, Log Scaling"]
    Feats --> Train["Train Candidate Models: Ridge Baseline & XGBoost"]
    Train --> Eval["Stage 4 Evaluation: MAE, Spearman Rho, Macro-F1, ECE, Platform Slices"]

    Eval --> Gate{"Passes Baseline & Calibration Gates?"}
    Gate -->|No| Tune["Reject & Log Experiment Findings"]
    Gate -->|Yes| Registry[("Versioned Model Artifact Registry")]

    Registry --> Serve["FastAPI ml-service (/v1/predict/content)"]
    Serve --> Monitor["prediction_logs: Drift & Rolling Error Monitoring"]
    Monitor -->|Drift or Scheduled Window| Split
```

---

## 7. Campaign Simulation Workflow

```mermaid
flowchart TD
    Start["User Configures Campaign in /campaigns"] --> Save["POST /api/campaigns (Persist Baseline in campaigns)"]
    Save --> Trigger["User Sets Scenario Overrides & Runs Simulation"]
    Trigger --> PostSim["POST /api/campaigns/:id/simulate"]
    PostSim --> Validate["Validate Budget, Duration, Cadence, & Hook Assumptions"]

    Validate --> Engine{"ML/Simulation Service Available?"}
    Engine -->|Yes| FastAPI["ml-service Monte Carlo Engine (N=2000 Trials)"]
    Engine -->|No| Fallback["Backend Parametric Statistical Estimator"]

    FastAPI --> Bounds["Compute p10, p50, p90 Reach & Amplification Factor"]
    Fallback --> Bounds
    Bounds --> Drivers["Identify Sensitivity Drivers & Explicit Assumption Risks"]
    Drivers --> PersistSim["Save Immutable Snapshot in campaign_simulations (is_simulation=true)"]
    PersistSim --> Render["Render Distribution Bands & Assumption Disclaimers in UI"]
```
