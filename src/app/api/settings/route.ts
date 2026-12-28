import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { slugify } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(255).nullable().optional(),
  address: z.string().trim().nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  whatsapp: z.string().trim().max(30).nullable().optional(),
  mapsUrl: z.string().trim().max(500).nullable().optional(),
  wifiName: z.string().trim().max(100).nullable().optional(),
  wifiPass: z.string().trim().max(100).nullable().optional(),
  currencySymbol: z.string().trim().min(1).max(10).default('₹'),
  currencyPosition: z.enum(['before', 'after']).default('before'),
  taxLabel: z.string().trim().max(100).nullable().optional(),
  serviceChargeNote: z.string().trim().max(255).nullable().optional(),
  logo: z.string().nullable().optional(),
  coverImage: z.string().nullable().optional(),
  whatsappOrderEnabled: z.boolean().default(true),
  callWaiterEnabled: z.boolean().default(true),
  noindexEnabled: z.boolean().default(false),
  promoBanner: z.string().trim().max(255).nullable().optional(),
  gstPercent: z.number().min(0).max(50).optional(),
  autoBillEnabled: z.boolean().optional(),
  gstNumber: z.string().trim().max(30).nullable().optional(),
  upiId: z.string().trim().max(100).nullable().optional(),
  defaultLang: z.string().max(10).default('en'),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid settings.' }, { status: 422 });

  const cleanSlug = slugify(parsed.data.slug);
  if (!cleanSlug) return NextResponse.json({ ok: false, error: 'Invalid slug.' }, { status: 422 });

  const conflict = await prisma.restaurant.findFirst({
    where: { slug: cleanSlug, id: { not: user.restaurantId } },
  });
  if (conflict) return NextResponse.json({ ok: false, error: 'That menu URL slug is already taken.' }, { status: 409 });

  const updated = await prisma.restaurant.update({
    where: { id: user.restaurantId },
    data: {
      name: parsed.data.name,
      slug: cleanSlug,
      tagline: parsed.data.tagline || null,
      address: parsed.data.address || null,
      phone: parsed.data.phone || null,
      whatsapp: parsed.data.whatsapp || null,
      mapsUrl: parsed.data.mapsUrl || null,
      wifiName: parsed.data.wifiName || null,
      wifiPass: parsed.data.wifiPass || null,
      currencySymbol: parsed.data.currencySymbol,
      currencyPosition: parsed.data.currencyPosition,
      taxLabel: parsed.data.taxLabel || null,
      serviceChargeNote: parsed.data.serviceChargeNote || null,
      logo: parsed.data.logo !== undefined ? parsed.data.logo || null : undefined,
      coverImage: parsed.data.coverImage !== undefined ? parsed.data.coverImage || null : undefined,
      whatsappOrderEnabled: parsed.data.whatsappOrderEnabled,
      callWaiterEnabled: parsed.data.callWaiterEnabled,
      noindexEnabled: parsed.data.noindexEnabled,
      promoBanner: parsed.data.promoBanner !== undefined ? parsed.data.promoBanner || null : undefined,
      gstPercent: parsed.data.gstPercent !== undefined ? parsed.data.gstPercent : undefined,
      autoBillEnabled: parsed.data.autoBillEnabled !== undefined ? parsed.data.autoBillEnabled : undefined,
      gstNumber: parsed.data.gstNumber !== undefined ? parsed.data.gstNumber || null : undefined,
      upiId: parsed.data.upiId !== undefined ? parsed.data.upiId || null : undefined,
      defaultLang: parsed.data.defaultLang,
    },
  });

  return NextResponse.json({ ok: true, restaurant: updated });
}
