# Initial Requirements — Virality Checker Platform

**SDLC Phase:** Phase 1 — Baseline Assessment and Requirement Analysis  
**Date:** 2026-12-09  
**Purpose:** Establish a formal, verifiable baseline of Functional Requirements (FR) and Non-Functional Requirements (NFR) before entering Phase 2 (System Analysis and Design).

---

## 1. Functional Requirements (FR)

### FR-1: Content Virality Analysis
- **FR-1.1:** Users shall submit content metadata (`title`, `description`, `platform`, `category`, `targetAudience`, optional `hashtags`, `creatorFollowerCount`, and optional `historicalEngagement`: `views`, `likes`, `comments`, `shares`) for virality evaluation.
- **FR-1.2:** Client-side validation, shared scoring validation, and backend TypeBox schemas shall enforce identical field constraints (`title` 4–200 chars, `description` 15–5000 chars, supported platform/category enums).
- **FR-1.3:** The system shall return six factor scores (0–100), overall score (0–100), `potentialLevel` (`low` | `medium` | `high`), qualitative feedback (`strengths`, `weaknesses`, `improvements`, `alternativeHooks`, `contentVariations`, `platformSuggestions`), `historicalDataUsed`, and `isPrototype` / model metadata.
- **FR-1.4:** Users shall be able to re-run/regenerate an analysis from the results view and inspect stored `historicalEngagement` metrics on saved records.

### FR-2: Analysis History & Persistence
- **FR-2.1:** Every completed content analysis shall persist in PostgreSQL (`analyses`) and remain retrievable by ID and paginated list.
- **FR-2.2:** Users shall search by `title`/`description`, filter by `platform` and `category`, sort by `createdAt` or `overallScore` (`asc`/`desc`), paginate (`page`, `pageSize` ≤ 100), view full analysis details, and delete records with confirmation.
- **FR-2.3:** Persistence failures shall never silently fall back to fake/demo data; errors must surface cleanly with retry actions.

### FR-3: Real-Data Dashboard
- **FR-3.1:** The Dashboard (`/`) shall display live aggregated metrics from persisted analyses (total analyses, average score, high-potential count, platform breakdown, score distribution, and clickable recent analyses linking to detail views).
- **FR-3.2:** When no analyses exist yet, the Dashboard shall render a clean empty state rather than mixing real user data with fabricated demo numbers.

### FR-4: Content Idea Generator (`/ideas`)
- **FR-4.1:** Replace pure client-side mock generation with a backend endpoint (`POST /api/ideas/generate`) and optional persistence (`ContentIdea` model) so generated ideas can be saved, revisited, and sent directly into the Content Analyzer (`/analyze`).
- **FR-4.2:** Clearly label heuristic/template-generated ideas vs. AI-assisted generation once integrated.

### FR-5: Trend Intelligence (`/trends`)
- **FR-5.1:** Serve trends from a backend endpoint (`GET /api/trends`) backed by either explicitly labeled demo seed data or authorized external trend APIs (cached in Redis/PostgreSQL).
- **FR-5.2:** Never present synthetic trend numbers as live market data (`isMockData` and source attribution required).

### FR-6: Startup Idea Analyzer (`/startup`)
- **FR-6.1:** Provide backend validation, scoring, and persistence (`POST /api/startup/analyze`, `GET /api/startup/analyses`, `DELETE /api/startup/analyses/:id`) for startup evaluations, preserving the explicit distinction between social virality potential and business viability.

### FR-7: Authentication & Multi-User Isolation
- **FR-7.1:** Introduce user accounts (`User` table) and authentication (JWT / session cookies) before multi-user deployment.
- **FR-7.2:** Scope all analysis, idea, and startup history queries and mutations by authenticated `userId` (`analyses.user_id` promoted from nullable placeholder to enforced foreign key).

### FR-8: Machine Learning Service Integration
- **FR-8.1:** Implement the Python/FastAPI ML service (`POST /predict`, `POST /analyze-text`, `GET /health`) per `frontend/README.md` Stages 2–5.
- **FR-8.2:** Backend `AnalysisService` shall call the ML service when enabled/healthy and gracefully fall back to the heuristic engine (transparently updating `isPrototype` and `scoringSource`/`modelVersion`).

---

## 2. Non-Functional Requirements (NFR)

- **NFR-1 (Reliability & Error Transparency):** All API responses shall conform to `{ success: true, data, meta }` or `{ success: false, error: { code, message, details? }, meta }`. Internal errors and DB failures (`503`) shall never expose stack traces, SQL, or credentials.
- **NFR-2 (Security):** Enforce strict production `CORS_ORIGINS`, `@fastify/helmet` headers, `trustProxy` awareness behind load balancers, request size limits, distributed rate limiting (via Redis), and authenticated ownership checks on user-owned records.
- **NFR-3 (Performance & Caching):** Cache read-heavy trend/dashboard aggregations in Redis (`REDIS_URL`) with defined TTLs; keep heuristic analysis latency < 100 ms and ML inference p95 < 1,500 ms.
- **NFR-4 (Maintainability & Architecture):** Eliminate cross-app relative TypeScript imports by introducing a shared workspace package (`packages/shared`); manage all DB schema changes exclusively through versioned Prisma migrations (`prisma/migrations/`).
- **NFR-5 (Testability & CI/CD):** Maintain automated unit tests, live PostgreSQL integration tests, UI component/E2E tests, strict TypeScript (`tsc --noEmit`), ESLint, and production builds in CI. Move/develop workspace outside OneDrive sync folders or exclude `node_modules` from cloud reparse points to prevent build/test hangs.
- **NFR-6 (Transparency & Ethics):** All heuristic, mock, and prototype outputs must retain clear user-facing disclaimers; trained ML outputs must report model version and evaluation limitations.
