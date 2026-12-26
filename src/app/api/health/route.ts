import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function safeErrorReason(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Unknown error';
  const e = err as { code?: string; name?: string; message?: string };
  const raw = [e.name, e.code, e.message].filter(Boolean).join(' | ');
  // Never leak connection strings or credentials
  return raw.replace(/postgres(ql)?:\/\/[^\s'"]+/gi, 'postgresql://[redacted]').slice(0, 240);
}

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      app: process.env.NEXT_PUBLIC_APP_NAME || 'MenuQR SaaS',
      runtime: 'nextjs',
      database: 'connected',
      time: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        app: process.env.NEXT_PUBLIC_APP_NAME || 'MenuQR SaaS',
        runtime: 'nextjs',
        database: 'unavailable',
        hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
        error: safeErrorReason(err),
        time: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
