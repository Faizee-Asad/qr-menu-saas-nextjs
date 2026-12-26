import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  minSelect: z.number().int().min(0).default(0),
  maxSelect: z.number().int().min(1).default(1),
  addons: z.array(z.object({ name: z.string().trim().min(1).max(120), price: z.number().min(0) })).default([]),
});

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.addonGroup.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Group not found.' }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });

  const group = await prisma.$transaction(async (tx) => {
    await tx.addon.deleteMany({ where: { groupId: id } });
    return tx.addonGroup.update({
      where: { id },
      data: {
        name: parsed.data.name,
        minSelect: parsed.data.minSelect,
        maxSelect: Math.max(parsed.data.minSelect, parsed.data.maxSelect),
        addons: {
          create: parsed.data.addons.map((a) => ({ name: a.name, price: a.price })),
        },
      },
      include: { addons: true },
    });
  });

  return NextResponse.json({ ok: true, group });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  const existing = await prisma.addonGroup.findFirst({ where: { id, restaurantId: user.restaurantId } });
  if (!existing) return NextResponse.json({ ok: false, error: 'Group not found.' }, { status: 404 });

  await prisma.addonGroup.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
