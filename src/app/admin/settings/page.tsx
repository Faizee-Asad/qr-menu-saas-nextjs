import { getAllSettings } from '@/lib/utils';
import { AdminSettingsClient } from '@/components/AdminSettingsClient';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const settings = await getAllSettings();
  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Global Settings</h1>
          <p className="muted-text">Configure platform defaults, GST, and Razorpay keys.</p>
        </div>
      </div>
      <AdminSettingsClient initial={settings} />
    </div>
  );
}
