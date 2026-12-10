-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "analyses" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "target_audience" TEXT NOT NULL,
    "hashtags" TEXT[],
    "creator_follower_count" INTEGER,
    "historical_views" INTEGER,
    "historical_likes" INTEGER,
    "historical_comments" INTEGER,
    "historical_shares" INTEGER,
    "overall_score" DOUBLE PRECISION NOT NULL,
    "potential_level" TEXT NOT NULL,
    "factor_scores" JSONB NOT NULL,
    "strengths" TEXT[],
    "weaknesses" TEXT[],
    "improvements" TEXT[],
    "alternative_hooks" TEXT[],
    "content_variations" TEXT[],
    "platform_suggestions" TEXT[],
    "is_prototype" BOOLEAN NOT NULL DEFAULT true,
    "historical_data_used" BOOLEAN NOT NULL DEFAULT false,
    "user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "analyses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "analyses_created_at_idx" ON "analyses"("created_at" DESC);

-- CreateIndex
CREATE INDEX "analyses_overall_score_idx" ON "analyses"("overall_score" DESC);

-- CreateIndex
CREATE INDEX "analyses_platform_created_at_idx" ON "analyses"("platform", "created_at" DESC);

-- CreateIndex
CREATE INDEX "analyses_category_created_at_idx" ON "analyses"("category", "created_at" DESC);

-- CreateIndex
CREATE INDEX "analyses_user_id_idx" ON "analyses"("user_id");
