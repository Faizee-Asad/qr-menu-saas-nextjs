import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { markPaymentPaidAndActivate } from '@/lib/razorpay';
import { recordAuditLog } from '@/lib/utils';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });
  const id = Number((await params).id);

  const payment = await prisma.payment.findUnique({ where: { id } });
  if (!payment) return NextResponse.json({ ok: false, error: 'Payment not found.' }, { status: 404 });

  await markPaymentPaidAndActivate(id);
  await recordAuditLog('admin.payment_approved', admin.id, payment.restaurantId, { paymentId: id });
  return NextResponse.json({ ok: true });
}
