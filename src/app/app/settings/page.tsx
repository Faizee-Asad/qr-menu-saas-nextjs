import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { SettingsClient } from '@/components/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;
  const r = await prisma.restaurant.findUniqueOrThrow({ where: { id: user.restaurantId } });

  return (
    <div>
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Restaurant Settings</h1>
          <p className="muted-text">Manage branding, Wi-Fi, WhatsApp ordering, and public menu details.</p>
        </div>
      </div>
      <SettingsClient
        initial={{
          name: r.name,
          slug: r.slug,
          tagline: r.tagline || '',
          address: r.address || '',
          phone: r.phone || '',
          whatsapp: r.whatsapp || '',
          mapsUrl: r.mapsUrl || '',
          wifiName: r.wifiName || '',
          wifiPass: r.wifiPass || '',
          currencySymbol: r.currencySymbol,
          currencyPosition: r.currencyPosition,
          taxLabel: r.taxLabel || '',
          serviceChargeNote: r.serviceChargeNote || '',
          logo: r.logo || '',
          coverImage: r.coverImage || '',
          whatsappOrderEnabled: r.whatsappOrderEnabled,
          callWaiterEnabled: r.callWaiterEnabled,
          noindexEnabled: r.noindexEnabled,
          promoBanner: r.promoBanner || '',
          gstPercent: Number(r.gstPercent),
          autoBillEnabled: r.autoBillEnabled,
          gstNumber: r.gstNumber || '',
          upiId: r.upiId || '',
          defaultLang: r.defaultLang,
        }}
      />
    </div>
  );
}
