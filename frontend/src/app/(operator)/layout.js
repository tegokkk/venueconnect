import OperatorShell from '@/components/admin/operator-shell';

// OperatorShell resolves session and active route metadata on the client.
export const instant = false;

export default function OperatorLayout({ children }) {
  return <OperatorShell>{children}</OperatorShell>;
}
