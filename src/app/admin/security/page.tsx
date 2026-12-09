import SecuritySettings from '@/features/admin/components/SecuritySettings';
import { requirePageActor } from '@/server/auth/page-access';

export default async function SecurityPage() {
  const actor = await requirePageActor('faculty.read');
  return <SecuritySettings email={actor.email} />;
}
