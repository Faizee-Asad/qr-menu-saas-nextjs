import crypto from 'crypto';
import { getSetting } from './utils';
import { prisma } from './prisma';

export async function getRazorpayCredentials() {
  const keyId = ((await getSetting('razorpay_key_id')) || process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = ((await getSetting('razorpay_key_secret')) || process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = ((await getSetting('razorpay_webhook_secret')) || process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  return {
    keyId,
    keySecret,
    webhookSecret,
    configured: keyId !== '' && keySecret !== '',
  };
}

export async function createRazorpayOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  const creds = await getRazorpayCredentials();
  if (!creds.configured) {
    throw new Error('Razorpay keys are not configured yet. Use Manual UPI/Bank transfer or configure Razorpay keys in Super Admin settings.');
  }

  const auth = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      payment_capture: 1,
      notes,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Failed to create Razorpay order.');
  }
  return data as { id: string; amount: number; currency: string };
}

export async function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string): Promise<boolean> {
  const creds = await getRazorpayCredentials();
  if (!creds.keySecret || !orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', creds.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function verifyRazorpayWebhookSignature(rawBody: string, signature: string): Promise<boolean> {
  const creds = await getRazorpayCredentials();
  if (!creds.webhookSecret || !rawBody || !signature) return false;
  const expected = crypto.createHmac('sha256', creds.webhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createPendingPaymentWithSubscription(params: {
  restaurantId: number;
  planId: number;
  billingCycle: 'monthly' | 'yearly';
  amount: number;
  tax: number;
  method: string;
  gatewayRef: string;
}) {
  const now = new Date();
  const endsAt = new Date(now);
  endsAt.setDate(endsAt.getDate() + (params.billingCycle === 'yearly' ? 365 : 30));

  return prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.create({
      data: {
        restaurantId: params.restaurantId,
        planId: params.planId,
        startsAt: now,
        endsAt,
        status: 'pending',
        billingCycle: params.billingCycle,
      },
    });

    const payment = await tx.payment.create({
      data: {
        restaurantId: params.restaurantId,
        subscriptionId: subscription.id,
        amount: params.amount,
        tax: params.tax,
        method: params.method,
        gatewayRef: params.gatewayRef,
        status: 'pending',
      },
    });

    return { paymentId: payment.id, subscriptionId: subscription.id };
  });
}

export async function markPaymentPaidAndActivate(paymentId: number, gatewayRef?: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { subscription: true },
    });
    if (!payment || payment.status === 'paid') return payment;

    const invoiceNo = `INV-${new Date().getFullYear()}-${String(payment.id).padStart(5, '0')}`;
    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'paid',
        paidAt: new Date(),
        invoiceNo: payment.invoiceNo ?? invoiceNo,
        gatewayRef: gatewayRef ?? payment.gatewayRef,
      },
    });

    if (payment.subscriptionId && payment.subscription) {
      await tx.subscription.updateMany({
        where: { restaurantId: payment.restaurantId, status: 'active' },
        data: { status: 'expired' },
      });

      const startsAt = new Date();
      const endsAt = new Date(startsAt);
      endsAt.setDate(endsAt.getDate() + (payment.subscription.billingCycle === 'yearly' ? 365 : 30));

      await tx.subscription.update({
        where: { id: payment.subscriptionId },
        data: { status: 'active', startsAt, endsAt },
      });
    }

    await tx.restaurant.update({
      where: { id: payment.restaurantId },
      data: { status: 'active' },
    });

    return updatedPayment;
  });
}
