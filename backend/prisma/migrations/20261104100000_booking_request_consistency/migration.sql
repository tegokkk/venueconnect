ALTER TABLE "Booking"
  ADD COLUMN "requestedFacilities" JSONB,
  ADD COLUMN "requestKey" UUID,
  ADD COLUMN "requestHash" TEXT;

CREATE UNIQUE INDEX "Booking_requesterId_requestKey_key"
  ON "Booking"("requesterId", "requestKey");
