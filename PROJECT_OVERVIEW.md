# Project Overview — Virality Checker Platform

**SDLC Phase:** Phase 1 — Baseline Assessment and Requirement Analysis  
**Date:** 2026-12-09

---

## 1. Vision & Purpose

The **Virality Checker Platform** is a web application designed to help content creators, marketers, and startup founders evaluate content ideas before publication, discover emerging trends, and generate platform-tailored hooks and variations.

Per `frontend/README.md` and explicit in-app notices, the system is currently an **engineering prototype**:
- Current virality scores are computed by a **deterministic, transparent heuristic scoring engine** (`frontend/src/lib/scoring.ts`) using hand-tuned weights and text/metadata rules.
- It is explicitly **not** a trained machine learning predictor yet; a staged ML pipeline (dataset curation, XGBoost + Sentence Transformers, offline evaluation, and FastAPI serving) is planned for later phases.

---

## 2. Current System Architecture

```text
+-----------------------------------------------------------------------+
|                        Frontend (Next.js 15 / React 19)               |
|  Port 3000 (NEXT_PUBLIC_API_URL -> default http://localhost:4000)     |
|                                                                       |
|  Live API Pages:                                                      |
|   - /analyze  (AnalyzePage -> POST /api/analyze)                      |
|   - /history  (HistoryPage -> GET/DELETE /api/analyses[/:id])         |
|                                                                       |
|  Client-Only / Mock Pages:                                            |
|   - /         (DashboardPage -> hardcoded DEMO_ANALYSES/DEMO_TRENDS)  |
|   - /ideas    (IdeasPage -> demo-data.ts generateContentIdeas)        |
|   - /trends   (TrendsPage -> demo-data.ts generateTrendTopics)        |
|   - /startup  (StartupPage -> demo-data.ts generateStartupAnalysis)   |
|   - /settings (SettingsPage -> static environment/status cards)       |
+-----------------------------------+-----------------------------------+
                                    | HTTP / JSON (CORS + Rate Limit)
                                    v
+-----------------------------------------------------------------------+
|                       Backend API (Fastify 5 / TypeScript)            |
|  Port 4000                                                            |
|   - GET  /api/health          (liveness + Prisma SELECT 1 DB probe)   |
|   - POST /api/analyze         (TypeBox validation + scoring + save)   |
|   - GET  /api/analyses        (paginated search/filter/sort)          |
|   - GET  /api/analyses/:id    (single record lookup)                  |
|   - DELETE /api/analyses/:id  (record deletion)                       |
|                                                                       |
|  Shared Scoring Bridge:                                               |
|   backend/src/shared/scoring.ts -> ../../../frontend/src/lib/scoring  |
+-----------------------------------+-----------------------------------+
                                    | Prisma ORM (@prisma/client)
                                    v
+-----------------------------------------------------------------------+
|                     PostgreSQL 16 (docker-compose.yml)                |
|   Table: analyses (stores inputs, factor_scores JSON, feedback lists) |
+-----------------------------------------------------------------------+

Planned / Not Yet Present in Repo:
  - Redis Cache (REDIS_URL placeholder only)
  - Python FastAPI ML Service (ML_SERVICE_URL placeholder only)
  - Authentication / User Accounts (nullable user_id column reserved)
```

---

## 3. Technology Stack

| Layer | Technology (Verified in `package.json` / Config) |
|---|---|
| Frontend Framework | Next.js `^15.4.0` (App Router), React `^19.0.0`, TypeScript `^5.7.3` |
| Frontend UI & Charts | Tailwind CSS `^3.4.17`, Radix UI (`dialog`, `dropdown-menu`, `select`), Recharts `^2.15.0`, Lucide React `^0.468.0` |
| Backend Framework | Fastify `^5.2.1`, TypeScript `^5.7.3`, `@sinclair/typebox` `^0.34.33` |
| Backend Middleware | `@fastify/cors` `^11.0.1`, `@fastify/rate-limit` `^10.2.2`, `dotenv` `^16.4.7` |
| Database & ORM | PostgreSQL 16 (`postgres:16-alpine` via Docker Compose), Prisma `^6.19.3` |
| Testing | Vitest `^3.2.7` (both frontend and backend; backend uses `app.inject()` + `FakeDb`) |

---

## 4. Target Users & Core Workflows

1. **Social Media Creators & Marketers**
   - Evaluate content ideas for **Instagram Reels**, **YouTube Shorts**, **LinkedIn**, and **X (Twitter)** across 13 content categories and 10 audience segments.
   - Review six factor scores (`hookStrength`, `audienceRelevance`, `novelty`, `shareability`, `emotionalAppeal`, `trendAlignment`), strengths, weaknesses, actionable improvements, alternative hooks, content variations, and platform-specific tips.
   - Search, filter, sort, revisit, and delete saved analyses in History.
2. **Startup Founders (Secondary Module)**
   - Evaluate startup ideas on problem clarity, audience fit, differentiation, social sharing potential, and content marketing opportunities (explicitly separated from business viability).
3. **Future ML & Operations Stakeholders**
   - Transition from heuristic scoring to calibrated ML models while keeping transparent prototype/model versioning and auditability.
