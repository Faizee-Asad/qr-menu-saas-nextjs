import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getBaseUrl, getClientIp } from '@/lib/utils';

const schema = z.object({
  email: z.string().trim().email(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit('forgot_password', ip, 5, 600))) {
      return NextResponse.json({ ok: false, error: 'Too many requests. Please try again later.' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Please enter a valid email address.' }, { status: 422 });
    }

    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    let previewResetUrl: string | undefined;

    if (user && user.status === 'active') {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.passwordReset.deleteMany({ where: { userId: user.id } });
      await prisma.passwordReset.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      const resetUrl = `${getBaseUrl(req)}/reset-password?token=${rawToken}&email=${encodeURIComponent(user.email)}`;
      // Log link in development or when SMTP is not yet wired up
      if (process.env.NODE_ENV !== 'production' || !process.env.SMTP_HOST) {
        console.log('[Password Reset Link]', resetUrl);
        if (process.env.NODE_ENV !== 'production') {
          previewResetUrl = resetUrl;
        }
      }
    }

    return NextResponse.json({
      ok: true,
      message: 'If an account matches that email, a password reset link has been generated.',
      ...(previewResetUrl ? { previewResetUrl } : {}),
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to process request.' }, { status: 500 });
  }
}
