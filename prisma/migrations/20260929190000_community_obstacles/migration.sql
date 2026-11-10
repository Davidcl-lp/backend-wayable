-- Preserve the prototype records until their fields can be reviewed and
-- migrated deliberately. Prisma no longer maps these legacy tables.
ALTER TABLE IF EXISTS "IncidentVote" RENAME TO "LegacyIncidentVote";
ALTER TABLE IF EXISTS "Incident" RENAME TO "LegacyIncident";
ALTER TYPE "IncidentVoteValue" RENAME TO "LegacyIncidentVoteValue";
ALTER TYPE "IncidentType" RENAME TO "LegacyIncidentType";

CREATE TYPE "PhysicalObstacleType" AS ENUM ('BLOCKED_PASSAGE', 'NARROW_PASSAGE', 'DAMAGED_SURFACE', 'RAISED_KERB', 'UNEXPECTED_STEPS', 'TEMPORARY_WORKS', 'OTHER_PHYSICAL_OBSTACLE');
CREATE TYPE "PhysicalObstacleStatus" AS ENUM ('PENDING', 'VERIFIED', 'DISPUTED', 'RESOLVED', 'REJECTED', 'EXPIRED');
CREATE TYPE "ObstacleVoteValue" AS ENUM ('CONFIRM_PRESENT', 'CONFIRM_RESOLVED', 'REJECT_INACCURATE');
CREATE TYPE "ObstaclePathSide" AS ENUM ('LEFT', 'RIGHT', 'CROSSING', 'WHOLE_WIDTH', 'UNKNOWN');
CREATE TYPE "ObstacleDirection" AS ENUM ('BOTH', 'FORWARD', 'REVERSE');
CREATE TYPE "ObstaclePermanence" AS ENUM ('TEMPORARY', 'PERMANENT', 'UNKNOWN');
CREATE TYPE "ReputationEventType" AS ENUM ('REPORT_VERIFIED', 'REPORT_REJECTED', 'VOTE_ALIGNED', 'VOTE_MISALIGNED', 'COMPENSATION');

CREATE TABLE "PhysicalObstacle" (
  "id" TEXT NOT NULL,
  "type" "PhysicalObstacleType" NOT NULL,
  "status" "PhysicalObstacleStatus" NOT NULL DEFAULT 'PENDING',
  "description" TEXT NOT NULL,
  "reportedLatitude" DOUBLE PRECISION NOT NULL,
  "reportedLongitude" DOUBLE PRECISION NOT NULL,
  "snappedLatitude" DOUBLE PRECISION NOT NULL,
  "snappedLongitude" DOUBLE PRECISION NOT NULL,
  "locationAccuracyMeters" DOUBLE PRECISION,
  "snapDistanceMeters" DOUBLE PRECISION NOT NULL,
  "osmWayId" TEXT,
  "segmentStartNodeId" TEXT,
  "segmentEndNodeId" TEXT,
  "affectedSide" "ObstaclePathSide" NOT NULL,
  "affectedDirection" "ObstacleDirection" NOT NULL,
  "affectedRadiusMeters" DOUBLE PRECISION NOT NULL DEFAULT 3,
  "blocksPassage" BOOLEAN NOT NULL,
  "canBeBypassed" BOOLEAN,
  "minimumClearWidthCentimeters" INTEGER,
  "verticalBarrierHeightCentimeters" INTEGER,
  "affectedLengthMeters" DOUBLE PRECISION,
  "stepCount" INTEGER,
  "hasRamp" BOOLEAN,
  "hasHandrail" BOOLEAN,
  "permanence" "ObstaclePermanence" NOT NULL,
  "expectedEndAt" TIMESTAMP(3),
  "observedAt" TIMESTAMP(3) NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "authorWeightAtCreation" DOUBLE PRECISION NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "authorId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PhysicalObstacle_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PhysicalObstacle_confidence_check" CHECK ("confidence" >= 0 AND "confidence" <= 1),
  CONSTRAINT "PhysicalObstacle_dimensions_check" CHECK (
    ("minimumClearWidthCentimeters" IS NULL OR "minimumClearWidthCentimeters" >= 0) AND
    ("verticalBarrierHeightCentimeters" IS NULL OR "verticalBarrierHeightCentimeters" >= 0) AND
    ("affectedLengthMeters" IS NULL OR "affectedLengthMeters" >= 0) AND
    ("stepCount" IS NULL OR "stepCount" >= 0)
  )
);

CREATE TABLE "ObstacleVote" (
  "id" TEXT NOT NULL,
  "value" "ObstacleVoteValue" NOT NULL,
  "observedAt" TIMESTAMP(3) NOT NULL,
  "weightAtCast" DOUBLE PRECISION NOT NULL,
  "obstacleId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ObstacleVote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ObstacleEvidence" (
  "id" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "obstacleId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ObstacleEvidence_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ObstacleRevision" (
  "id" TEXT NOT NULL,
  "revision" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "obstacleId" TEXT NOT NULL,
  "editorId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ObstacleRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ObstacleStatusTransition" (
  "id" TEXT NOT NULL,
  "previousStatus" "PhysicalObstacleStatus" NOT NULL,
  "nextStatus" "PhysicalObstacleStatus" NOT NULL,
  "reason" TEXT NOT NULL,
  "obstacleId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ObstacleStatusTransition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserReputation" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "positiveEvidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "negativeEvidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "score" DOUBLE PRECISION NOT NULL DEFAULT 50,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UserReputation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReputationEvent" (
  "id" TEXT NOT NULL,
  "deduplicationKey" TEXT NOT NULL,
  "type" "ReputationEventType" NOT NULL,
  "positiveEvidenceDelta" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "negativeEvidenceDelta" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "userId" TEXT NOT NULL,
  "obstacleId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReputationEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PhysicalObstacle_reportedLatitude_reportedLongitude_idx" ON "PhysicalObstacle"("reportedLatitude", "reportedLongitude");
CREATE INDEX "PhysicalObstacle_snappedLatitude_snappedLongitude_idx" ON "PhysicalObstacle"("snappedLatitude", "snappedLongitude");
CREATE INDEX "PhysicalObstacle_osmWayId_idx" ON "PhysicalObstacle"("osmWayId");
CREATE INDEX "PhysicalObstacle_status_expectedEndAt_idx" ON "PhysicalObstacle"("status", "expectedEndAt");
CREATE INDEX "PhysicalObstacle_authorId_idx" ON "PhysicalObstacle"("authorId");
CREATE UNIQUE INDEX "ObstacleVote_obstacleId_userId_key" ON "ObstacleVote"("obstacleId", "userId");
CREATE INDEX "ObstacleVote_userId_idx" ON "ObstacleVote"("userId");
CREATE INDEX "ObstacleEvidence_obstacleId_idx" ON "ObstacleEvidence"("obstacleId");
CREATE UNIQUE INDEX "ObstacleRevision_obstacleId_revision_key" ON "ObstacleRevision"("obstacleId", "revision");
CREATE INDEX "ObstacleStatusTransition_obstacleId_createdAt_idx" ON "ObstacleStatusTransition"("obstacleId", "createdAt");
CREATE UNIQUE INDEX "UserReputation_userId_key" ON "UserReputation"("userId");
CREATE UNIQUE INDEX "ReputationEvent_deduplicationKey_key" ON "ReputationEvent"("deduplicationKey");
CREATE INDEX "ReputationEvent_userId_createdAt_idx" ON "ReputationEvent"("userId", "createdAt");
CREATE INDEX "ReputationEvent_obstacleId_idx" ON "ReputationEvent"("obstacleId");

ALTER TABLE "PhysicalObstacle" ADD CONSTRAINT "PhysicalObstacle_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ObstacleVote" ADD CONSTRAINT "ObstacleVote_obstacleId_fkey" FOREIGN KEY ("obstacleId") REFERENCES "PhysicalObstacle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ObstacleVote" ADD CONSTRAINT "ObstacleVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ObstacleEvidence" ADD CONSTRAINT "ObstacleEvidence_obstacleId_fkey" FOREIGN KEY ("obstacleId") REFERENCES "PhysicalObstacle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ObstacleRevision" ADD CONSTRAINT "ObstacleRevision_obstacleId_fkey" FOREIGN KEY ("obstacleId") REFERENCES "PhysicalObstacle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ObstacleStatusTransition" ADD CONSTRAINT "ObstacleStatusTransition_obstacleId_fkey" FOREIGN KEY ("obstacleId") REFERENCES "PhysicalObstacle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserReputation" ADD CONSTRAINT "UserReputation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReputationEvent" ADD CONSTRAINT "ReputationEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReputationEvent" ADD CONSTRAINT "ReputationEvent_obstacleId_fkey" FOREIGN KEY ("obstacleId") REFERENCES "PhysicalObstacle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
