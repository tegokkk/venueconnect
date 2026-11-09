import { ForbiddenError } from '@/server/errors';

export async function getAssignedBuildingIds(db, userId, role) {
  const rows = await db.buildingAssignment.findMany({
    where: { userId, role }, select: { buildingId: true }
  });
  return rows.map(({ buildingId }) => buildingId);
}

export async function assertBuildingAssignment(db, userId, buildingId, role) {
  const assignment = await db.buildingAssignment.findUnique({
    where: { userId_buildingId_role: { userId, buildingId, role } }, select: { id: true }
  });
  if (!assignment) throw new ForbiddenError('This building is assigned to another officer');
}
