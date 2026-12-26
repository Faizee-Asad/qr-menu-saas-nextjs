import { NextResponse } from 'next/server';
import { getCurrentUser, setSessionCookie } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordAuditLog } from '@/lib/utils';

export async function POST() {
  const current = await getCurrentUser();
  if (!current?.impersonatorId) {
    return NextResponse.json({ ok: true, redirect: '/app' });
  }

  const admin = await prisma.user.findUnique({ where: { id: current.impersonatorId } });
  if (!admin || admin.role !== 'super_admin' || admin.status !== 'active') {
    return NextResponse.json({ ok: false, error: 'Original admin session is no longer valid.' }, { status: 403 });
  }

  await setSessionCookie({ uid: admin.id, role: 'super_admin', rid: null });
  await recordAuditLog('admin.impersonate_stop', admin.id, current.restaurantId);

  return NextResponse.json({ ok: true, redirect: '/admin/restaurants' });
}
