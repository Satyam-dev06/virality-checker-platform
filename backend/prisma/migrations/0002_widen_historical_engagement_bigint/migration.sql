-- AlterTable
ALTER TABLE "analyses"
ALTER COLUMN "historical_views" SET DATA TYPE BIGINT,
ALTER COLUMN "historical_likes" SET DATA TYPE BIGINT,
ALTER COLUMN "historical_comments" SET DATA TYPE BIGINT,
ALTER COLUMN "historical_shares" SET DATA TYPE BIGINT;
