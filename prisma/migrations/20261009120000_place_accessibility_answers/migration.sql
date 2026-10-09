-- CreateTable
CREATE TABLE "PlaceAccessibilityAnswer" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "answer" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlaceAccessibilityAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlaceAccessibilityAnswer_placeId_userId_questionId_key" ON "PlaceAccessibilityAnswer"("placeId", "userId", "questionId");

-- CreateIndex
CREATE INDEX "PlaceAccessibilityAnswer_placeId_questionId_idx" ON "PlaceAccessibilityAnswer"("placeId", "questionId");

-- AddForeignKey
ALTER TABLE "PlaceAccessibilityAnswer" ADD CONSTRAINT "PlaceAccessibilityAnswer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
