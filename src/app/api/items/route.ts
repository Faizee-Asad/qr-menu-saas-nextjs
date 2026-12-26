import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { checkItemLimit } from '@/lib/plan-guard';

const itemSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(1, 'Item name is required.').max(160),
  nameAlt: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().nullable().optional(),
  descriptionAlt: z.string().trim().nullable().optional(),
  price: z.number().min(0),
  image: z.string().nullable().optional(),
  foodType: z.enum(['veg', 'nonveg', 'egg']).default('veg'),
  spiceLevel: z.enum(['none', 'mild', 'medium', 'hot']).default('none'),
  tags: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  isSoldout: z.boolean().optional(),
  variants: z.array(z.object({ label: z.string().trim().min(1).max(80), price: z.number().min(0) })).optional(),
  addonGroupIds: z.array(z.number().int().positive()).optional(),
});

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const items = await prisma.item.findMany({
    where: { restaurantId: user.restaurantId },
    include: {
      category: { select: { id: true, name: true } },
      variants: { orderBy: { sortOrder: 'asc' } },
      addonGroups: { select: { groupId: true } },
    },
    orderBy: [{ categoryId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
  });

  return NextResponse.json({
    ok: true,
    items: items.map((i) => ({
      ...i,
      price: Number(i.price),
      variants: i.variants.map((v) => ({ ...v, price: Number(v.price) })),
      addonGroupIds: i.addonGroups.map((g) => g.groupId),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const limitCheck = await checkItemLimit(user.restaurantId, 1);
  if (!limitCheck.allowed) {
    return NextResponse.json({ ok: false, error: limitCheck.message }, { status: 403 });
  }

  const parsed = itemSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid item data.' }, { status: 422 });
  }

  const cat = await prisma.category.findFirst({ where: { id: parsed.data.categoryId, restaurantId: user.restaurantId } });
  if (!cat) return NextResponse.json({ ok: false, error: 'Selected category not found.' }, { status: 404 });

  const validGroupIds = parsed.data.addonGroupIds?.length
    ? (
        await prisma.addonGroup.findMany({
          where: { restaurantId: user.restaurantId, id: { in: parsed.data.addonGroupIds } },
          select: { id: true },
        })
      ).map((g) => g.id)
    : [];

  const count = await prisma.item.count({ where: { restaurantId: user.restaurantId, categoryId: cat.id } });

  const item = await prisma.item.create({
    data: {
      restaurantId: user.restaurantId,
      categoryId: cat.id,
      name: parsed.data.name,
      nameAlt: parsed.data.nameAlt || null,
      description: parsed.data.description || null,
      descriptionAlt: parsed.data.descriptionAlt || null,
      price: parsed.data.price,
      image: parsed.data.image || null,
      foodType: parsed.data.foodType,
      spiceLevel: parsed.data.spiceLevel,
      tagsJson: parsed.data.tags ?? [],
      isActive: parsed.data.isActive ?? true,
      isSoldout: parsed.data.isSoldout ?? false,
      sortOrder: count,
      variants: {
        create: (parsed.data.variants ?? []).map((v, idx) => ({
          label: v.label,
          price: v.price,
          sortOrder: idx,
        })),
      },
      addonGroups: {
        create: validGroupIds.map((groupId) => ({ groupId })),
      },
    },
    include: { variants: true, addonGroups: true },
  });

  return NextResponse.json({ ok: true, item: { ...item, price: Number(item.price) } }, { status: 201 });
}
