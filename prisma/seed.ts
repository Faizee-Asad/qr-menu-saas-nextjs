import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const plans = [
    {
      name: 'Trial (14 Days)',
      slug: 'trial',
      priceMonthly: 0,
      priceYearly: 0,
      limitsJson: { items: 50, categories: 10, tables: 5 },
      featuresJson: {
        images: true,
        variants_addons: false,
        whatsapp_order: true,
        analytics: 'basic',
        multi_language: false,
        remove_branding: false,
        custom_domain: false,
      },
      isActive: true,
      sortOrder: 1,
    },
    {
      name: 'Starter',
      slug: 'starter',
      priceMonthly: 299,
      priceYearly: 2990,
      limitsJson: { items: 150, categories: 30, tables: 25 },
      featuresJson: {
        images: true,
        variants_addons: true,
        whatsapp_order: true,
        analytics: 'basic',
        multi_language: false,
        remove_branding: false,
        custom_domain: false,
      },
      isActive: true,
      sortOrder: 2,
    },
    {
      name: 'Pro',
      slug: 'pro',
      priceMonthly: 699,
      priceYearly: 6990,
      limitsJson: { items: -1, categories: -1, tables: -1 },
      featuresJson: {
        images: true,
        variants_addons: true,
        whatsapp_order: true,
        analytics: 'advanced',
        multi_language: true,
        remove_branding: true,
        custom_domain: true,
      },
      isActive: true,
      sortOrder: 3,
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { slug: plan.slug },
      update: {
        name: plan.name,
        priceMonthly: plan.priceMonthly,
        priceYearly: plan.priceYearly,
        limitsJson: plan.limitsJson,
        featuresJson: plan.featuresJson,
        isActive: plan.isActive,
        sortOrder: plan.sortOrder,
      },
      create: plan,
    });
  }

  const defaultSettings: Array<[string, string]> = [
    ['site_name', 'MenuQR SaaS'],
    ['support_email', 'support@example.com'],
    ['support_phone', ''],
    ['announcement_banner', ''],
    ['trial_days', '14'],
    ['grace_days', '3'],
    ['gst_percent', '18'],
    ['require_email_verification', '0'],
  ];

  for (const [key, value] of defaultSettings) {
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  const adminPasswordHash = await bcrypt.hash('ChangeMe@123', 10);
  await prisma.user.upsert({
    where: { email: 'admin@menuqr.local' },
    update: { name: 'Super Admin' },
    create: {
      restaurantId: null,
      name: 'Super Admin',
      email: 'admin@menuqr.local',
      phone: '+919000000000',
      passwordHash: adminPasswordHash,
      role: 'super_admin',
      emailVerifiedAt: new Date(),
      status: 'active',
    },
  });

  console.log('Seeded plans, settings, and default Super Admin (admin@menuqr.local / ChangeMe@123).');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
