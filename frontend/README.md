# Virality Checker — AI-Powered Content Analysis Platform

A full-stack AI/ML platform for analyzing social media content virality potential, generating content ideas, and discovering trends.

## ⚠️ Prototype Notice

This is a **prototype demo**. All scores shown are heuristic estimates, NOT predictions from a trained ML model. A proper ML pipeline is being built in stages.

## Technology Stack

### Frontend
- Next.js 15 with App Router
- React 19
- TypeScript
- Tailwind CSS
- Recharts for visualizations
- Lucide icons

### Backend (Implemented for Content Analyzer & History)
- Node.js + TypeScript
- Fastify 5 for REST APIs (`/api/health`, `/api/analyze`, `/api/analyses`)

### ML Service (Planned)
- Python + FastAPI
- XGBoost, scikit-learn, Sentence Transformers

### Database (Implemented for Analyses; Migrations Added; Auth Planned)
- PostgreSQL + Prisma ORM (`analyses` table; SQL migrations in `backend/prisma/migrations/`)
- Redis for caching (Planned)

## Getting Started

### Prerequisites
- Node.js >= 20.9 (or >= 22)
- npm >= 10

### Installation (From Repository Root)

Because npm 11 skips `@prisma/client` postinstall lifecycle scripts unless explicitly allowed, run `prisma:generate` right after `npm ci`:

```bash
npm ci
npm run prisma:generate
```

### Development & Verification (From Repository Root)

```bash
npm run dev:backend   # builds @virality/shared, generates Prisma Client, starts Fastify API
npm run dev:frontend  # builds @virality/shared, starts Next.js app on http://localhost:3000
npm run typecheck     # typechecks @virality/shared, backend, and frontend
npm run lint          # runs frontend ESLint checks
npm run test          # runs shared, frontend, and backend Vitest suites
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build (From Repository Root)

```bash
npm run build         # builds @virality/shared, generates Prisma Client, builds backend & frontend
npm run start:backend
npm run start:frontend
```

## Features

### Dashboard
- Total analyses count
- Average virality score
- Recent analyses list
- Platform breakdown chart
- Score distribution visualization
- Trending topics (mock data)
- Quick action buttons

### Content Virality Analyzer
- Input form for content title, description, platform, category
- Target audience selection
- Optional hashtags and follower count
- Results showing:
  - Virality score (0-100)
  - Potential classification (low/medium/high)
  - Component scores (hook, relevance, novelty, shareability, emotion, trend)
  - Strengths and weaknesses
  - Improvement suggestions
  - Alternative hooks
  - Content variations

### Content Idea Generator
- Generate 10 ideas based on niche and audience
- Each idea includes: hook, format, target audience, reason, CTA, estimated score

### Trend Intelligence
- Mock trending topics with growth rates
- Audience relevance and competition estimates
- Related content ideas
- Clearly labeled as mock data

### Startup Analyzer
- Analyze startup ideas for virality potential
- Separate from business viability assessment
- Problem clarity, differentiation, social sharing potential scores

### Analysis History
- Search and filter past analyses stored in PostgreSQL
- View detailed breakdowns and delete saved records

## Architecture

```
frontend/
├── src/
│   ├── app/                 # Next.js App Router pages
│   │   ├── analyze/         # Content analysis page
│   │   ├── ideas/           # Content idea generator
│   │   ├── trends/          # Trend intelligence
│   │   ├── startup/         # Startup analyzer
│   │   ├── history/         # Analysis history
│   │   ├── settings/        # Settings page
│   │   ├── layout.tsx       # Root layout with sidebar
│   │   └── page.tsx         # Dashboard
│   ├── components/
│   │   ├── layout/          # Sidebar, Header
│   │   ├── ui/              # ScoreRing, ScoreBar, StatCard
│   │   ├── dashboard/       # Charts
│   │   ├── analyze/         # Analysis form & results
│   │   ├── history/         # Analysis list
│   │   └── shared/          # Prototype badge
│   ├── lib/
│   │   ├── demo-data.ts     # Prototype data generators
│   │   └── utils.ts         # Utility functions
│   ├── types/
│   │   └── index.ts         # TypeScript types
│   └── app/
│       └── globals.css      # Global styles
├── .env.local              # Local environment variables
├── .env.example            # Environment template
├── package.json
└── README.md
```

## Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Frontend (`frontend/.env.local`):
- `NEXT_PUBLIC_API_URL` — Fastify backend base URL (defaults to `http://localhost:4000`)

Backend (`backend/.env`) & Future Services:
- `DATABASE_URL` — PostgreSQL connection string (used by `backend/`)
- `REDIS_URL` — Redis connection string (Planned)
- `ML_SERVICE_URL` — FastAPI ML service endpoint (Planned)

## ML Pipeline Stages

### Stage 1: Baseline (Current)
- Heuristic prototype scoring clearly labeled as such
- Rule-based estimates for demonstration

### Stage 2: Dataset (Planned)
- Design dataset schema with platform, post text, engagement metrics
- Document data provenance and limitations

### Stage 3: Training (Planned)
- XGBoost classifier for low/medium/high categories
- Sentence Transformer embeddings as text features
- Time-based validation split

### Stage 4: Evaluation (Planned)
- MAE, RMSE for regression
- Precision, recall, F1 for classification
- Calibration analysis

### Stage 5: FastAPI Integration (Planned)
- POST /predict endpoint
- POST /analyze-text endpoint
- GET /health endpoint

## Security Notes

- All secrets kept in environment variables
- API keys never exposed to frontend
- Input validation on all forms
- CORS to be configured for production
- Rate limiting and request size limits configured
- Authentication required before exposing private user data

## License

MIT
