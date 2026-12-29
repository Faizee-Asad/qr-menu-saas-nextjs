import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/utils';
import { findOrCreateOpenTableSession } from '@/lib/billing';

const orderSchema = z.object({
  restaurantId: z.number().int().nonnegative(),
  tableId: z.number().int().positive().nullable().optional(),
  tableLabel: z.string().max(60).optional(),
  guestName: z.string().max(100).optional(),
  guestPhone: z.string().max(30).optional(),
  guestAddress: z.string().max(500).optional(),
  pickupTime: z.string().max(40).optional(),
  note: z.string().max(500).optional(),
  mode: z.enum(['dine_in', 'takeaway', 'delivery']).default('dine_in'),
  couponCode: z.string().max(40).optional(),
  sentViaWhatsapp: z.boolean().default(false),
  items: z
    .array(
      z.object({
        itemId: z.number().int().positive().optional(),
        name: z.string().min(1).max(160),
        variantLabel: z.string().max(80).nullable().optional(),
        addonsText: z.string().max(300).nullable().optional(),
        unitPrice: z.number().min(0),
        qty: z.number().int().min(1).max(99),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const status = req.nextUrl.searchParams.get('status') || '';
  const where = {
    restaurantId: user.restaurantId,
    ...(status && ['new', 'preparing', 'ready', 'served', 'cancelled'].includes(status)
      ? { status: status as 'new' | 'preparing' | 'ready' | 'served' | 'cancelled' }
      : {}),
  };

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: { orderBy: { id: 'asc' } },
      bill: { select: { id: true, billNo: true, status: true, total: true } },
      tableSession: {
        select: {
          id: true,
          sessionCode: true,
          tableLabel: true,
          status: true,
          bill: { select: { id: true, billNo: true, status: true, total: true } },
        },
      },
    },
    orderBy: { id: 'desc' },
    take: 100,
  });

  return NextResponse.json({
    ok: true,
    orders: orders.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal),
      discount: Number(o.discount),
      tax: Number(o.tax),
      total: Number(o.total),
      bill: o.bill ? { ...o.bill, total: Number(o.bill.total) } : null,
      items: o.items.map((it) => ({ ...it, unitPrice: Number(it.unitPrice), lineTotal: Number(it.lineTotal) })),
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!(await checkRateLimit('order_create', ip, 30, 300))) {
      return NextResponse.json({ ok: false, error: 'Too many orders submitted. Please wait a moment.' }, { status: 429 });
    }

    const parsed = orderSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid order.' }, { status: 422 });
    }

    const d = parsed.data;
    if (d.restaurantId === 0) {
      return NextResponse.json({ ok: true, demo: true, orderNo: `DEMO-${Math.floor(1000 + Math.random() * 9000)}` });
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: d.restaurantId } });
    if (!restaurant) return NextResponse.json({ ok: false, error: 'Restaurant not found.' }, { status: 404 });

    const subtotal = d.items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
    let discount = 0;
    let appliedCode: string | null = null;

    if (d.couponCode) {
      const code = d.couponCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({
        where: { restaurantId_code: { restaurantId: restaurant.id, code } },
      });
      if (
        coupon &&
        coupon.isActive &&
        (!coupon.expiresAt || coupon.expiresAt >= new Date()) &&
        subtotal >= Number(coupon.minOrder)
      ) {
        appliedCode = coupon.code;
        discount =
          coupon.discountType === 'percent'
            ? Math.round((subtotal * Number(coupon.value)) / 100 * 100) / 100
            : Math.min(subtotal, Number(coupon.value));
      }
    }

    const gstPct = Math.max(0, Number(restaurant.gstPercent) || 0);
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * (gstPct / 100) * 100) / 100;
    const total = Math.round((taxable + tax) * 100) / 100;
    const orderNo = `ORD-${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;

    // Dine-in orders stay attached to ONE open TableSession until the guests finish at the counter
    let tableSessionId: number | null = null;
    let sessionCode: string | null = null;
    if (d.mode === 'dine_in') {
      const session = await findOrCreateOpenTableSession({
        restaurantId: restaurant.id,
        tableId: d.tableId ?? null,
        tableLabel: d.tableLabel || 'Walk-in',
      });
      tableSessionId = session.id;
      sessionCode = session.sessionCode;
    }

    const order = await prisma.order.create({
      data: {
        orderNo,
        restaurantId: restaurant.id,
        tableId: d.tableId ?? null,
        tableSessionId,
        tableLabel: d.tableLabel || (d.mode === 'dine_in' ? 'Walk-in' : null),
        guestName: d.guestName || null,
        guestPhone: d.guestPhone || null,
        guestAddress: d.guestAddress || null,
        pickupTime: d.pickupTime || null,
        note: d.note || null,
        mode: d.mode,
        status: 'new',
        couponCode: appliedCode,
        subtotal,
        discount,
        tax,
        total,
        sentViaWhatsapp: d.sentViaWhatsapp,
        items: {
          create: d.items.map((it) => ({
            itemId: it.itemId ?? null,
            name: it.name,
            variantLabel: it.variantLabel || null,
            addonsText: it.addonsText || null,
            unitPrice: it.unitPrice,
            qty: it.qty,
            lineTotal: it.unitPrice * it.qty,
          })),
        },
      },
      include: { items: true },
    });

    return NextResponse.json({
      ok: true,
      orderNo: order.orderNo,
      id: order.id,
      tableSessionId,
      sessionCode,
      runningTab: d.mode === 'dine_in',
    }, { status: 201 });
  } catch (err) {
    console.error('Order create error:', err);
    return NextResponse.json({ ok: false, error: 'Unable to save order.' }, { status: 500 });
  }
}
