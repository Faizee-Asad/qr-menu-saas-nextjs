import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { checkCategoryLimit } from '@/lib/plan-guard';

const createSchema = z.object({
  name: z.string().trim().min(1, 'Category name is required.').max(120),
  nameAlt: z.string().trim().max(120).nullable().optional(),
  image: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  availableFrom: z.string().max(8).nullable().optional(),
  availableTo: z.string().max(8).nullable().optional(),
});

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const categories = await prisma.category.findMany({
    where: { restaurantId: user.restaurantId },
    include: { _count: { select: { items: true } } },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });

  return NextResponse.json({ ok: true, categories });
}

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const limitCheck = await checkCategoryLimit(user.restaurantId, 1);
  if (!limitCheck.allowed) {
    return NextResponse.json({ ok: false, error: limitCheck.message }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
  }

  const count = await prisma.category.count({ where: { restaurantId: user.restaurantId } });
  const category = await prisma.category.create({
    data: {
      restaurantId: user.restaurantId,
      name: parsed.data.name,
      nameAlt: parsed.data.nameAlt || null,
      image: parsed.data.image || null,
      isActive: parsed.data.isActive ?? true,
      availableFrom: parsed.data.availableFrom || null,
      availableTo: parsed.data.availableTo || null,
      sortOrder: count,
    },
  });

  return NextResponse.json({ ok: true, category }, { status: 201 });
}
