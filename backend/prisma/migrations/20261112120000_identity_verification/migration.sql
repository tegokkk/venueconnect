CREATE TYPE "IdentityVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TABLE "IdentityVerification" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "requestedCategory" "ApplicantCategory" NOT NULL,
  "status" "IdentityVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "version" INTEGER NOT NULL DEFAULT 1,
  "storageKey" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "reviewNote" TEXT,
  "reviewedById" UUID,
  "reviewedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "IdentityVerification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "IdentityVerification_internal_category" CHECK ("requestedCategory" IN ('MAHASISWA', 'DOSEN_PEGAWAI')),
  CONSTRAINT "IdentityVerification_file_size" CHECK ("fileSize" BETWEEN 8 AND 5242880),
  CONSTRAINT "IdentityVerification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "IdentityVerification_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "IdentityVerification_userId_key" ON "IdentityVerification"("userId");
CREATE INDEX "IdentityVerification_status_updatedAt_idx" ON "IdentityVerification"("status", "updatedAt");
CREATE TABLE "JobState" (
  "name" TEXT NOT NULL,
  "lastAttemptAt" TIMESTAMPTZ NOT NULL,
  "lastSuccessAt" TIMESTAMPTZ,
  "lastFailureAt" TIMESTAMPTZ,
  "lastResult" JSONB,
  CONSTRAINT "JobState_pkey" PRIMARY KEY ("name")
);
