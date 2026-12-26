import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminSession, setSessionCookie } from '@/lib/auth';
import { recordAuditLog } from '@/lib/utils';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
  const id = Number((await params).id);

  const restaurant = await prisma.restaurant.findUnique({ where: { id }, include: { owner: true } });
  if (!restaurant || restaurant.owner.status !== 'active') {
    return NextResponse.json({ ok: false, error: 'Owner account not active.' }, { status: 404 });
  }

  await recordAuditLog('admin.impersonate_start', admin.id, id);
  await setSessionCookie({ uid: restaurant.owner.id, role: 'owner', rid: restaurant.id, imp: admin.id });

  return NextResponse.json({ ok: true, redirect: '/app' });
}
