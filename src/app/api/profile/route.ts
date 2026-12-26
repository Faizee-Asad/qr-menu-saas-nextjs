import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, requireOwnerSession, verifyPassword } from '@/lib/auth';

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).nullable().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireOwnerSession();
  if (!session) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });

  let passwordHash: string | undefined;
  if (parsed.data.newPassword) {
    if (parsed.data.newPassword.length < 8) {
      return NextResponse.json({ ok: false, error: 'New password must be at least 8 characters.' }, { status: 422 });
    }
    const dbUser = await prisma.user.findUnique({ where: { id: session.id } });
    if (!dbUser || !(await verifyPassword(parsed.data.currentPassword || '', dbUser.passwordHash))) {
      return NextResponse.json({ ok: false, error: 'Current password is incorrect.' }, { status: 400 });
    }
    passwordHash = await hashPassword(parsed.data.newPassword);
  }

  await prisma.user.update({
    where: { id: session.id },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      ...(passwordHash ? { passwordHash } : {}),
    },
  });

  return NextResponse.json({ ok: true, message: 'Profile updated.' });
}
