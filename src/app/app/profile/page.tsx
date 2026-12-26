import { requireOwnerSession } from '@/lib/auth';
import { ProfileClient } from '@/components/ProfileClient';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Owner Profile</h1>
          <p className="muted-text">Update your personal info and account password.</p>
        </div>
      </div>
      <ProfileClient initialName={user.name} email={user.email} initialPhone={user.phone || ''} />
    </div>
  );
}
