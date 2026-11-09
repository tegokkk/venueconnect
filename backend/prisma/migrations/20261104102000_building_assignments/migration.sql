CREATE TABLE "BuildingAssignment" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "buildingId" UUID NOT NULL,
  "role" "RoleType" NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BuildingAssignment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BuildingAssignment_role_check" CHECK ("role" IN ('APPROVER', 'BUILDING_OFFICER'))
);
CREATE UNIQUE INDEX "BuildingAssignment_userId_buildingId_role_key" ON "BuildingAssignment"("userId", "buildingId", "role");
CREATE INDEX "BuildingAssignment_buildingId_role_idx" ON "BuildingAssignment"("buildingId", "role");
ALTER TABLE "BuildingAssignment" ADD CONSTRAINT "BuildingAssignment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BuildingAssignment" ADD CONSTRAINT "BuildingAssignment_buildingId_fkey"
  FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE CASCADE ON UPDATE CASCADE;
