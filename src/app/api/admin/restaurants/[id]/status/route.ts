import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { recordAuditLog } from '@/lib/utils';

const schema = z.object({
  status: z.enum(['trial', 'active', 'expired', 'suspended']),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
  const id = Number((await params).id);

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid status.' }, { status: 422 });

  const restaurant = await prisma.restaurant.update({ where: { id }, data: { status: parsed.data.status } });
  await recordAuditLog('admin.restaurant_status', admin.id, id, { status: parsed.data.status });

  return NextResponse.json({ ok: true, restaurant });
}
