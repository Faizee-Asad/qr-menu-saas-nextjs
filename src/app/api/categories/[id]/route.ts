import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  nameAlt: z.string().trim().max(120).nullable().optional(),
  image: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  availableFrom: z.string().max(8).nullable().optional(),
  availableTo: z.string().max(8).nullable().optional(),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.category.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
  }

  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.nameAlt !== undefined ? { nameAlt: parsed.data.nameAlt || null } : {}),
      ...(parsed.data.image !== undefined ? { image: parsed.data.image || null } : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      ...(parsed.data.availableFrom !== undefined ? { availableFrom: parsed.data.availableFrom || null } : {}),
      ...(parsed.data.availableTo !== undefined ? { availableTo: parsed.data.availableTo || null } : {}),
    },
  });

  return NextResponse.json({ ok: true, category });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.category.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });

  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
