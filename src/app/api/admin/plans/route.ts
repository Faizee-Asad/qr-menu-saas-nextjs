import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { recordAuditLog, slugify } from '@/lib/utils';

const schema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(60),
  priceMonthly: z.number().min(0),
  priceYearly: z.number().min(0),
  limitItems: z.number().int(),
  limitCategories: z.number().int(),
  limitTables: z.number().int(),
  featVariantsAddons: z.boolean().default(false),
  featWhatsappOrder: z.boolean().default(true),
  featAnalytics: z.enum(['basic', 'advanced']).default('basic'),
  featMultiLanguage: z.boolean().default(false),
  featRemoveBranding: z.boolean().default(false),
  featCustomDomain: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid plan.' }, { status: 422 });

  const d = parsed.data;
  const payload = {
    name: d.name,
    slug: slugify(d.slug),
    priceMonthly: d.priceMonthly,
    priceYearly: d.priceYearly,
    limitsJson: { items: d.limitItems, categories: d.limitCategories, tables: d.limitTables },
    featuresJson: {
      images: true,
      variants_addons: d.featVariantsAddons,
      whatsapp_order: d.featWhatsappOrder,
      analytics: d.featAnalytics,
      multi_language: d.featMultiLanguage,
      remove_branding: d.featRemoveBranding,
      custom_domain: d.featCustomDomain,
    },
    isActive: d.isActive,
    sortOrder: d.sortOrder,
  };

  if (d.id) {
    const plan = await prisma.plan.update({ where: { id: d.id }, data: payload });
    await recordAuditLog('admin.plan_updated', admin.id, null, { planId: plan.id });
    return NextResponse.json({ ok: true, plan });
  }
  const plan = await prisma.plan.create({ data: payload });
  await recordAuditLog('admin.plan_created', admin.id, null, { planId: plan.id });
  return NextResponse.json({ ok: true, plan }, { status: 201 });
}
