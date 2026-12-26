import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

const schema = z.object({
  theme: z.enum(['classic', 'modern', 'compact', 'dark', 'editorial']),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color.'),
  font: z.string().trim().min(2).max(80),
});

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid design options.' }, { status: 422 });

  const updated = await prisma.restaurant.update({
    where: { id: user.restaurantId },
    data: {
      theme: parsed.data.theme,
      primaryColor: parsed.data.primaryColor,
      font: parsed.data.font,
    },
  });

  return NextResponse.json({ ok: true, restaurant: updated });
}
