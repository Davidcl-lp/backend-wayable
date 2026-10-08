-- Name and position of reviewed places, for the reviews map.
CREATE TABLE "ReviewedPlace" (
    "placeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewedPlace_pkey" PRIMARY KEY ("placeId")
);

CREATE INDEX "ReviewedPlace_latitude_longitude_idx" ON "ReviewedPlace"("latitude", "longitude");
