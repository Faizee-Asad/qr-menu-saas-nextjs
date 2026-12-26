import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { markPaymentPaidAndActivate, verifyRazorpayWebhookSignature } from '@/lib/razorpay';
import { recordAuditLog } from '@/lib/utils';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';

  const valid = await verifyRazorpayWebhookSignature(rawBody, signature);
  if (!valid) {
    return NextResponse.json({ ok: false, error: 'Invalid webhook signature.' }, { status: 400 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const event = String(payload.event || '');
  if (event !== 'payment.captured' && event !== 'order.paid') {
    return NextResponse.json({ ok: true, ignored: event });
  }

  const p = (payload.payload as { payment?: { entity?: { id?: string; order_id?: string } }; order?: { entity?: { id?: string } } }) || {};
  const orderId = p.payment?.entity?.order_id || p.order?.entity?.id || '';
  const paymentIdRef = p.payment?.entity?.id || '';

  let payment = orderId ? await prisma.payment.findUnique({ where: { gatewayRef: orderId } }) : null;
  if (!payment && paymentIdRef) {
    payment = await prisma.payment.findUnique({ where: { gatewayRef: paymentIdRef } });
  }

  if (payment) {
    await markPaymentPaidAndActivate(payment.id, paymentIdRef || orderId);
    await recordAuditLog('billing.webhook_activated', null, payment.restaurantId, { event, paymentId: payment.id });
  }

  return NextResponse.json({ ok: true });
}
