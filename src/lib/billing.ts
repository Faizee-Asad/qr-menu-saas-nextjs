import { prisma } from './prisma';

function formatBillNo(year: number, seq: number): string {
  return `BILL-${year}-${String(seq).padStart(5, '0')}`;
}

function calcRoundOff(amount: number): { roundOff: number; rounded: number } {
  const rounded = Math.round(amount);
  const roundOff = Math.round((rounded - amount) * 100) / 100;
  return { roundOff, rounded };
}

/**
 * Idempotently generate an itemized GST bill for a single completed order.
 * Safe to call multiple times — returns the existing bill if one already exists.
 */
export async function generateBillForOrder(orderId: number, restaurantId: number) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.bill.findUnique({
      where: { orderId },
      include: { items: true },
    });
    if (existing) return existing;

    const order = await tx.order.findFirst({
      where: { id: orderId, restaurantId },
      include: { items: true, restaurant: { select: { gstPercent: true } } },
    });
    if (!order) {
      throw new Error('Order not found.');
    }

    const subtotal = Number(order.subtotal);
    const discount = Number(order.discount);
    const gstPercent = Number(order.restaurant.gstPercent ?? 5);
    const taxable = Math.max(0, subtotal - discount);
    const tax = Number(order.tax) > 0 ? Number(order.tax) : Math.round(taxable * (gstPercent / 100) * 100) / 100;
    const rawTotal = taxable + tax;
    const { roundOff, rounded } = calcRoundOff(rawTotal);

    const year = new Date().getFullYear();
    const count = await tx.bill.count({ where: { restaurantId } });
    const billNo = `${formatBillNo(year, count + 1)}-${Math.floor(10 + Math.random() * 89)}`;

    return tx.bill.create({
      data: {
        billNo,
        restaurantId,
        orderId: order.id,
        tableLabel: order.tableLabel,
        guestName: order.guestName,
        guestPhone: order.guestPhone,
        mode: order.mode,
        couponCode: order.couponCode,
        subtotal,
        discount,
        gstPercent,
        tax,
        roundOff,
        total: rounded,
        status: 'unpaid',
        items: {
          create: order.items.map((it) => ({
            name: it.name,
            variantLabel: it.variantLabel,
            addonsText: it.addonsText,
            unitPrice: it.unitPrice,
            qty: it.qty,
            lineTotal: it.lineTotal,
          })),
        },
      },
      include: { items: true },
    });
  });
}

/**
 * Combine multiple orders for the same table into one single final bill.
 */
export async function generateCombinedBill(orderIds: number[], restaurantId: number) {
  const uniqueIds = Array.from(new Set(orderIds));
  if (uniqueIds.length === 0) throw new Error('Select at least one order.');
  if (uniqueIds.length === 1) return generateBillForOrder(uniqueIds[0], restaurantId);

  return prisma.$transaction(async (tx) => {
    const orders = await tx.order.findMany({
      where: { id: { in: uniqueIds }, restaurantId },
      include: { items: true },
      orderBy: { id: 'asc' },
    });
    if (orders.length === 0) throw new Error('No matching orders found.');

    const restaurant = await tx.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { gstPercent: true },
    });

    const subtotal = orders.reduce((s, o) => s + Number(o.subtotal), 0);
    const discount = orders.reduce((s, o) => s + Number(o.discount), 0);
    const gstPercent = Number(restaurant.gstPercent ?? 5);
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * (gstPercent / 100) * 100) / 100;
    const { roundOff, rounded } = calcRoundOff(taxable + tax);

    const year = new Date().getFullYear();
    const count = await tx.bill.count({ where: { restaurantId } });
    const billNo = `${formatBillNo(year, count + 1)}-${Math.floor(10 + Math.random() * 89)}`;
    const first = orders[0];

    return tx.bill.create({
      data: {
        billNo,
        restaurantId,
        orderId: null,
        tableLabel: first.tableLabel,
        guestName: first.guestName,
        guestPhone: first.guestPhone,
        mode: first.mode,
        couponCode: orders.map((o) => o.couponCode).filter(Boolean).join(', ') || null,
        subtotal,
        discount,
        gstPercent,
        tax,
        roundOff,
        total: rounded,
        status: 'unpaid',
        items: {
          create: orders.flatMap((o) =>
            o.items.map((it) => ({
              name: it.name,
              variantLabel: it.variantLabel,
              addonsText: it.addonsText,
              unitPrice: it.unitPrice,
              qty: it.qty,
              lineTotal: it.lineTotal,
            }))
          ),
        },
      },
      include: { items: true },
    });
  });
}

export function serializeBill<T extends {
  subtotal: unknown;
  discount: unknown;
  gstPercent: unknown;
  tax: unknown;
  roundOff: unknown;
  total: unknown;
  items?: Array<{ unitPrice: unknown; lineTotal: unknown }>;
}>(bill: T) {
  return {
    ...bill,
    subtotal: Number(bill.subtotal),
    discount: Number(bill.discount),
    gstPercent: Number(bill.gstPercent),
    tax: Number(bill.tax),
    roundOff: Number(bill.roundOff),
    total: Number(bill.total),
    ...(bill.items
      ? {
          items: bill.items.map((it) => ({
            ...it,
            unitPrice: Number(it.unitPrice),
            lineTotal: Number(it.lineTotal),
          })),
        }
      : {}),
  };
}
