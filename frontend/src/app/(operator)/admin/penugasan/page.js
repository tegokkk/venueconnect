import BuildingAssignmentsContent from './penugasan-content';

export const instant = false;

const roleLabels = { APPROVER: 'Pejabat Penyetuju', BUILDING_OFFICER: 'Penjaga Gedung (Pemegang Kunci)' };

export default function BuildingAssignmentsPage() {
  return <BuildingAssignmentsContent roleLabels={roleLabels} />;
}
