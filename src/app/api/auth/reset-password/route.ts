import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';

const schema = z.object({
  email: z.string().trim().email(),
  token: z.string().min(10),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    if (!user) {
      return NextResponse.json({ ok: false, error: 'Invalid or expired reset link.' }, { status: 400 });
    }

    const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const resetRow = await prisma.passwordReset.findFirst({
      where: {
        userId: user.id,
        tokenHash,
        expiresAt: { gte: new Date() },
      },
    });

    if (!resetRow) {
      return NextResponse.json({ ok: false, error: 'Invalid or expired reset link.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.passwordReset.deleteMany({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({ ok: true, message: 'Password updated successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to reset password.' }, { status: 500 });
  }
}
