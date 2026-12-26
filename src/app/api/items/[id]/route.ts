import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const updateSchema = z.object({
  categoryId: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(160).optional(),
  nameAlt: z.string().trim().max(160).nullable().optional(),
  description: z.string().trim().nullable().optional(),
  descriptionAlt: z.string().trim().nullable().optional(),
  price: z.number().min(0).optional(),
  image: z.string().nullable().optional(),
  foodType: z.enum(['veg', 'nonveg', 'egg']).optional(),
  spiceLevel: z.enum(['none', 'mild', 'medium', 'hot']).optional(),
  tags: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  isSoldout: z.boolean().optional(),
  variants: z.array(z.object({ label: z.string().trim().min(1).max(80), price: z.number().min(0) })).optional(),
  addonGroupIds: z.array(z.number().int().positive()).optional(),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const item = await prisma.item.findFirst({
    where: { id, restaurantId: user.restaurantId },
    include: { variants: { orderBy: { sortOrder: 'asc' } }, addonGroups: { select: { groupId: true } } },
  });
  if (!item) return NextResponse.json({ ok: false, error: 'Item not found.' }, { status: 404 });

  return NextResponse.json({
    ok: true,
    item: {
      ...item,
      price: Number(item.price),
      variants: item.variants.map((v) => ({ ...v, price: Number(v.price) })),
      addonGroupIds: item.addonGroups.map((g) => g.groupId),
    },
  });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.item.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Item not found.' }, { status: 404 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
  }

  if (parsed.data.categoryId) {
    const cat = await prisma.category.findFirst({ where: { id: parsed.data.categoryId, restaurantId: user.restaurantId } });
    if (!cat) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (parsed.data.variants !== undefined) {
      await tx.itemVariant.deleteMany({ where: { itemId: id } });
      if (parsed.data.variants.length > 0) {
        await tx.itemVariant.createMany({
          data: parsed.data.variants.map((v, idx) => ({ itemId: id, label: v.label, price: v.price, sortOrder: idx })),
        });
      }
    }

    if (parsed.data.addonGroupIds !== undefined) {
      await tx.itemAddonGroup.deleteMany({ where: { itemId: id } });
      if (parsed.data.addonGroupIds.length > 0) {
        const valid = await tx.addonGroup.findMany({
          where: { restaurantId: user.restaurantId, id: { in: parsed.data.addonGroupIds } },
          select: { id: true },
        });
        if (valid.length > 0) {
          await tx.itemAddonGroup.createMany({
            data: valid.map((g) => ({ itemId: id, groupId: g.id })),
          });
        }
      }
    }

    return tx.item.update({
      where: { id },
      data: {
        ...(parsed.data.categoryId !== undefined ? { categoryId: parsed.data.categoryId } : {}),
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.nameAlt !== undefined ? { nameAlt: parsed.data.nameAlt || null } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
        ...(parsed.data.descriptionAlt !== undefined ? { descriptionAlt: parsed.data.descriptionAlt || null } : {}),
        ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
        ...(parsed.data.image !== undefined ? { image: parsed.data.image || null } : {}),
        ...(parsed.data.foodType !== undefined ? { foodType: parsed.data.foodType } : {}),
        ...(parsed.data.spiceLevel !== undefined ? { spiceLevel: parsed.data.spiceLevel } : {}),
        ...(parsed.data.tags !== undefined ? { tagsJson: parsed.data.tags } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        ...(parsed.data.isSoldout !== undefined ? { isSoldout: parsed.data.isSoldout } : {}),
      },
      include: { variants: true, addonGroups: true },
    });
  });

  return NextResponse.json({ ok: true, item: { ...updated, price: Number(updated.price) } });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.item.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Item not found.' }, { status: 404 });

  await prisma.item.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
