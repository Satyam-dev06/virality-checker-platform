# Machine Learning & Analytics Architecture — Virality Checker Platform

**SDLC Phase:** Phase 2 — System Analysis & Design  
**Current Status:** **Baseline Stage 1 Only** (No trained ML model exists in the repository; all current scores come from deterministic heuristic rules in `frontend/src/lib/scoring.ts`).  
**Alignment:** Extends Stages 2–5 outlined in `frontend/README.md`.

---

## 1. Honest Scope & Paradigm Separation

As of Phase 2, **no model has been trained and no empirical predictive accuracy exists yet.** The future `ml-service/` is designed to transition scoring from hand-tuned heuristics (`isPrototype: true`) to calibrated, evaluated models while strictly separating:

1. **Rule-Based Heuristics** (`@virality/shared`): Deterministic fallback engine (`scoring.ts`).
2. **Statistical Estimates**: Engagement-rate normalization, creator-tier percentiles, trend velocity z-scores.
3. **Machine-Learning Predictions**: Supervised models predicting normalized relative engagement outcomes (with uncertainty intervals, never a guarantee of virality).
4. **Generative AI Insights**: Optional LLM-assisted creative hooks/ideas (`generative_ai`), decoupled from numeric scoring.
5. **Campaign Simulations**: Parametric / Monte Carlo scenario projections (`p10`/`p50`/`p90` distributions) conditioned on explicit user assumptions.

---

## 2. Technology Stack Evaluation

| Layer | Selected Technology | Rationale | Alternatives Considered |
|---|---|---|---|
| **Service Framework** | **Python 3.11+ & FastAPI + Pydantic v2** | Async HTTP, automatic OpenAPI schema, native interoperability with Python ML ecosystem, matches `frontend/README.md` plan. | Node ONNX Runtime (harder Hugging Face tokenization & Pandas preprocessing); Flask (lacks native async + Pydantic v2 typing). |
| **Tabular Processing** | **Pandas & NumPy** | Standard vectorized tabular transforms, time-window splits, missing-value handling. | Polars (faster on huge data, unnecessary complexity at initial dataset scale). |
| **Text Embeddings** | **Hugging Face `sentence-transformers` (e.g., `all-MiniLM-L6-v2`)** | Compact 384-d embeddings, fast CPU inference (~10–30 ms/text), strong semantic signal for hooks/descriptions. | Fine-tuned BERT/RoBERTa (higher GPU cost); OpenAI embeddings API (external network latency & recurring API cost). |
| **Predictive Model** | **scikit-learn + XGBoost (or LightGBM)** | Strong performance on mixed tabular + embedding features, fast inference, native feature importance / SHAP explainability, handles missing engagement features cleanly. | Deep neural network (overfits small/medium tabular datasets, harder to explain). |

---

## 3. Data Collection & Licensing Considerations

1. **No Unauthorized Scraping:** Training data **must** originate from authorized platform APIs, licensed public research datasets, or opted-in creator telemetry—never unauthorized scraping that violates platform Terms of Service.
2. **Dataset Schema (Stage 2 Target):**
   - `post_id` (hashed/pseudonymized), `platform`, `category`, `published_at` (UTC timestamp), `title_or_hook`, `body_text`, `hashtags[]`, `creator_follower_count_at_post` (point-in-time), `target_audience_tag` (if known), `views_24h`, `views_7d`, `likes`, `comments`, `shares`, `data_source`, `license_type`.
3. **Target Variable Definition (Why Raw Views Fail):**
   - Raw views are heavily confounded by creator follower count and platform scale.
   - Define the primary regression target as **log-normalized relative engagement** or **within-platform, follower-tier percentile score** (e.g., `log1p(views_7d) - expected_log_views(platform, follower_tier)`), then map calibrated predictions onto a transparent `0–100` relative index alongside uncertainty bounds.
4. **Known Dataset Biases to Document:**
   - **Survivorship bias:** Viral/popular posts are over-represented in public feeds.
   - **Temporal drift:** Platform algorithms and hashtag trends shift rapidly.
   - **Creator-size confounding:** Large accounts achieve high raw reach even with weak hooks.
5. **Privacy & PII Scrubbing:** Strip handles (`@username`), emails, phone numbers, and non-public creator identifiers before persisting training snapshots.

---

## 4. Preprocessing & Feature Engineering Pipeline

Implemented as a reproducible **scikit-learn `Pipeline` / `ColumnTransformer`** so training and inference share identical transformations (preventing training-serving skew):

1. **Text Normalization:** Unicode NFKC normalization, whitespace cleanup, URL/mention placeholder replacement (`[URL]`, `[MENTION]`), emoji count & punctuation extraction (`?`, `!`, numeric specifics, word/sentence counts).
2. **Semantic Embeddings:** Encode `title + "\n" + description` using a pinned `sentence-transformers` model version (optionally PCA-reduced inside the training pipeline to prevent high-dimensional overfitting on small datasets).
3. **Numerical & Categorical Features:**
   - `log1p(creator_follower_count)` + missingness indicator flag.
   - `hashtag_count`, average hashtag length.
   - One-hot / target-encoded `platform` and `category`.
   - Historical creator engagement rate `(likes + comments + shares) / views` when available + missingness indicator (never impute `0` as "zero engagement" without a missingness flag).

---

## 5. Model Training & Validation Strategy (Stage 3)

1. **No Random Shuffling Leakage:** Split datasets using **time-based splits** (train on earlier months, validate on subsequent weeks, test on most recent window) AND **group-aware checks** (`GroupKFold` / creator-disjoint folds) so the same creator's posts do not leak across train and validation.
2. **Baseline First:** Always benchmark against:
   - Mean/median dummy baseline.
   - Current deterministic heuristic engine (`scoring.ts` output).
   - Regularized Ridge/Logistic Regression on tabular features.
   - An XGBoost model **must** outperform both the heuristic baseline and linear baseline on out-of-time validation before promotion.
3. **Dual Outputs:**
   - **Score Regression:** Predict normalized performance index (`0–100`) + quantile/conformal prediction interval (`[lower, upper]`).
   - **Tier Classification:** Predict `low` / `medium` / `high` probability distribution (`P(low)`, `P(medium)`, `P(high)`), calibrated with Platt scaling or isotonic regression.
4. **Explainability:** Compute per-prediction top feature/factor contributions (e.g., TreeSHAP grouped into the 6 user-facing dimensions or top contributing signals) rather than black-box scores.

---

## 6. Model Evaluation Criteria (Stage 4)

A candidate model is **rejected** unless it meets documented gates on the out-of-time test split:
- **Regression Metrics:** MAE, RMSE, $R^2$, and **Spearman rank correlation ($\rho$)** (critical because creators care about ranking idea A vs idea B).
- **Classification Metrics:** Macro-F1, Precision/Recall per tier (`low`/`medium`/`high`), PR-AUC.
- **Calibration:** Expected Calibration Error (ECE) and Brier Score so predicted tier probabilities match empirical frequencies.
- **Slice Evaluation:** Report metrics separately per `platform` (`instagram-reels`, `youtube-shorts`, `linkedin`, `x`) and creator follower tier (`<1K`, `1K–50K`, `50K+`) to detect underperforming segments.

---

## 7. Model Versioning, Serving & Fallback Architecture (Stage 5)

### 7.1 Model Registry & Artifacts
- Each trained release is stored as an immutable bundle:
  `artifacts/<model_name>/<semver>/` containing `model.joblib` / `model.ubj`, `preprocessor.joblib`, `metadata.json` (git commit SHA, dataset snapshot ID, feature schema hash, training date, evaluation metrics, `embedding_model_id`).
- `ml-service` loads the configured version at startup and rejects requests if feature schema hashes mismatch.

### 7.2 FastAPI Prediction Service (`ml-service/`)
- **Endpoints:**
  - `GET /v1/health` — Returns `{ status, modelLoaded, modelVersion, embeddingModel }`.
  - `POST /v1/predict/content` — Validates input with Pydantic v2, extracts features + embeddings, runs XGBoost inference, returns `{ overallScore, potentialLevel, factorScores, confidenceInterval, topDrivers, modelVersion, scoringMethod: "ml_prediction" }`.
  - `POST /v1/analyze-text` — Extracts NLP/readability/embedding diagnostics.
  - `POST /v1/simulate/campaign` — Runs vectorized NumPy Monte Carlo campaign simulations (e.g., 2,000 trials) returning `p10`/`p50`/`p90` reach & engagement estimates and sensitivity drivers.
- **Backend Fallback Policy:** Fastify `MlClient` uses a `2500ms` timeout and circuit breaker; on failure or when `ML_ENABLED=false`, Fastify computes scores with `@virality/shared` heuristics and records `fallbackUsed: true` in `prediction_logs`.

---

## 8. Monitoring & Retraining Strategy

1. **Telemetry (`prediction_logs` table):** Log `model_version`, `scoring_method`, `latency_ms`, `fallback_used`, `predicted_score`, and anonymized feature summary for every prediction.
2. **Drift Detection:** Run scheduled weekly checks comparing live request feature distributions (text length, follower count, platform mix, predicted score histogram) against the training reference distribution (PSI / KS tests).
3. **Ground-Truth Feedback Loop:** When creators voluntarily link or enter post-publish engagement (`actual_outcome_metrics`), compute rolling out-of-time MAE / rank correlation.
4. **Retraining Cadence:**
   - **Scheduled:** Monthly or quarterly retraining on rolling recent windows once live labeled volume is sufficient.
   - **Triggered:** Alert and initiate retraining if PSI > threshold, fallback rate spikes, or rolling MAE degrades beyond threshold.
   - **Promotion Gate:** Automated evaluation report must pass Stage 4 slice gates and receive explicit engineering review before updating the deployed `MODEL_VERSION`.
