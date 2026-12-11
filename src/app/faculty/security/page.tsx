import SecuritySettings from '@/features/admin/components/SecuritySettings';
import { requirePageActor } from '@/server/auth/page-access';

export default async function FacultySecurityPage() {
  const actor = await requirePageActor('faculty.self.read', { allowTemporaryPassword: true });
  return <SecuritySettings email={actor.email} mustChangePassword={actor.mustChangePassword} />;
}
