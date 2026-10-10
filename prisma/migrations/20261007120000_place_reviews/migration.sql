-- Opinions about a place's accessibility, one per person and place.
CREATE TABLE "PlaceReview" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessibilityRating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlaceReview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PlaceReview_accessibilityRating_check" CHECK ("accessibilityRating" BETWEEN 1 AND 5)
);

CREATE UNIQUE INDEX "PlaceReview_placeId_userId_key" ON "PlaceReview"("placeId", "userId");
CREATE INDEX "PlaceReview_placeId_updatedAt_idx" ON "PlaceReview"("placeId", "updatedAt");

ALTER TABLE "PlaceReview" ADD CONSTRAINT "PlaceReview_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
