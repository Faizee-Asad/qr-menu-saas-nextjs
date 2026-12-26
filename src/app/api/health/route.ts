import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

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
        error: process.env.NODE_ENV === 'development' ? String(err) : 'Database connection failed',
        time: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
