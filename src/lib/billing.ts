import { prisma } from './prisma';

function formatBillNo(year: number, seq: number): string {
  return `BILL-${year}-${String(seq).padStart(5, '0')}`;
}

export function calcRoundOff(amount: number): { roundOff: number; rounded: number } {
  const rounded = Math.round(amount);
  const roundOff = Math.round((rounded - amount) * 100) / 100;
  return { roundOff, rounded };
}

export interface MergeableItem {
  name: string;
  variantLabel: string | null;
  addonsText: string | null;
  unitPrice: number;
  qty: number;
  lineTotal: number;
}

/**
 * Merge identical dish lines across multiple rounds of the same table tab
 * (e.g., 2× Full Chicken + 2× Full Chicken => 4× Full Chicken).
 */
export function mergeOrderItems(items: Array<{
  name: string;
  variantLabel: string | null;
  addonsText: string | null;
  unitPrice: unknown;
  qty: number;
  lineTotal: unknown;
}>): MergeableItem[] {
  const map = new Map<string, MergeableItem>();
  for (const it of items) {
    if (it.qty <= 0) continue; // Skip fully returned items on the final merged bill
    const unitPrice = Number(it.unitPrice);
    const key = `${it.name.trim().toLowerCase()}|${(it.variantLabel || '').trim().toLowerCase()}|${(it.addonsText || '').trim().toLowerCase()}|${unitPrice.toFixed(2)}`;
    const existing = map.get(key);
    if (existing) {
      existing.qty += it.qty;
      existing.lineTotal = Math.round(existing.qty * existing.unitPrice * 100) / 100;
    } else {
      map.set(key, {
        name: it.name,
        variantLabel: it.variantLabel,
        addonsText: it.addonsText,
        unitPrice,
        qty: it.qty,
        lineTotal: Math.round(it.qty * unitPrice * 100) / 100,
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Find an existing OPEN TableSession for a dine-in table, or create a new one.
 */
export async function findOrCreateOpenTableSession(params: {
  restaurantId: number;
  tableId?: number | null;
  tableLabel?: string | null;
}) {
  const cleanLabel = (params.tableLabel || 'Walk-in').trim().slice(0, 60) || 'Walk-in';
  const existing = await prisma.tableSession.findFirst({
    where: {
      restaurantId: params.restaurantId,
      status: 'open',
      ...(params.tableId
        ? { tableId: params.tableId }
        : { tableLabel: { equals: cleanLabel, mode: 'insensitive' } }),
    },
    orderBy: { id: 'desc' },
  });
  if (existing) return existing;

  const year = new Date().getFullYear();
  const count = await prisma.tableSession.count({ where: { restaurantId: params.restaurantId } });
  const sessionCode = `TAB-${year}-${String(count + 1).padStart(4, '0')}-${Math.floor(10 + Math.random() * 89)}`;

  return prisma.tableSession.create({
    data: {
      sessionCode,
      restaurantId: params.restaurantId,
      tableId: params.tableId ?? null,
      tableLabel: cleanLabel,
      status: 'open',
    },
  });
}

/**
 * Close an open TableSession at the bill counter and create ONE single consolidated Bill
 * merging all non-cancelled order rounds. Idempotent via tableSessionId @unique.
 */
export async function closeTableSessionAndGenerateBill(sessionId: number, restaurantId: number) {
  return prisma.$transaction(async (tx) => {
    const existingBill = await tx.bill.findUnique({
      where: { tableSessionId: sessionId },
      include: { items: true },
    });
    if (existingBill) return existingBill;

    const session = await tx.tableSession.findFirst({
      where: { id: sessionId, restaurantId },
      include: {
        orders: {
          where: { status: { not: 'cancelled' } },
          include: { items: true },
          orderBy: { id: 'asc' },
        },
        restaurant: { select: { gstPercent: true } },
      },
    });
    if (!session) throw new Error('Table tab not found.');
    if (session.orders.length === 0) throw new Error('No active orders on this table tab.');

    const mergedItems = mergeOrderItems(session.orders.flatMap((o) => o.items));
    const subtotal = Math.round(mergedItems.reduce((s, it) => s + it.lineTotal, 0) * 100) / 100;
    const discount = Math.round(session.orders.reduce((s, o) => s + Number(o.discount), 0) * 100) / 100;
    const gstPercent = Number(session.restaurant.gstPercent ?? 5);
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * (gstPercent / 100) * 100) / 100;
    const { roundOff, rounded } = calcRoundOff(taxable + tax);

    const year = new Date().getFullYear();
    const count = await tx.bill.count({ where: { restaurantId } });
    const billNo = `${formatBillNo(year, count + 1)}-${Math.floor(10 + Math.random() * 89)}`;
    const couponCode = Array.from(new Set(session.orders.map((o) => o.couponCode).filter(Boolean))).join(', ') || null;
    const guestOrder = session.orders.find((o) => o.guestName || o.guestPhone);

    const bill = await tx.bill.create({
      data: {
        billNo,
        restaurantId,
        orderId: null,
        tableSessionId: session.id,
        tableLabel: session.tableLabel,
        guestName: guestOrder?.guestName ?? null,
        guestPhone: guestOrder?.guestPhone ?? null,
        mode: 'dine_in',
        couponCode,
        subtotal,
        discount,
        gstPercent,
        tax,
        roundOff,
        total: rounded,
        status: 'unpaid',
        items: {
          create: mergedItems.map((it) => ({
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

    await tx.tableSession.update({
      where: { id: session.id },
      data: { status: 'billed', closedAt: new Date() },
    });

    // Mark any open "bill" service requests for this table as resolved
    await tx.serviceRequest.updateMany({
      where: {
        restaurantId,
        type: 'bill',
        status: 'open',
        ...(session.tableId
          ? { tableId: session.tableId }
          : { tableLabel: { equals: session.tableLabel, mode: 'insensitive' } }),
      },
      data: { status: 'resolved' },
    });

    return bill;
  });
}

/**
 * Idempotently generate an itemized GST bill for a single Takeaway / Delivery order.
 */
export async function generateBillForOrder(orderId: number, restaurantId: number) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.bill.findUnique({ where: { orderId }, include: { items: true } });
    if (existing) return existing;

    const order = await tx.order.findFirst({
      where: { id: orderId, restaurantId },
      include: { items: true, restaurant: { select: { gstPercent: true } } },
    });
    if (!order) throw new Error('Order not found.');

    const subtotal = Number(order.subtotal);
    const discount = Number(order.discount);
    const gstPercent = Number(order.restaurant.gstPercent ?? 5);
    const taxable = Math.max(0, subtotal - discount);
    const tax = Number(order.tax) > 0 ? Number(order.tax) : Math.round(taxable * (gstPercent / 100) * 100) / 100;
    const { roundOff, rounded } = calcRoundOff(taxable + tax);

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
 * Combine multiple orders manually into one single merged bill.
 */
export async function generateCombinedBill(orderIds: number[], restaurantId: number) {
  const uniqueIds = Array.from(new Set(orderIds));
  if (uniqueIds.length === 0) throw new Error('Select at least one order.');
  if (uniqueIds.length === 1) return generateBillForOrder(uniqueIds[0], restaurantId);

  return prisma.$transaction(async (tx) => {
    const orders = await tx.order.findMany({
      where: { id: { in: uniqueIds }, restaurantId, status: { not: 'cancelled' } },
      include: { items: true },
      orderBy: { id: 'asc' },
    });
    if (orders.length === 0) throw new Error('No matching orders found.');

    const restaurant = await tx.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { gstPercent: true },
    });

    const mergedItems = mergeOrderItems(orders.flatMap((o) => o.items));
    const subtotal = Math.round(mergedItems.reduce((s, it) => s + it.lineTotal, 0) * 100) / 100;
    const discount = Math.round(orders.reduce((s, o) => s + Number(o.discount), 0) * 100) / 100;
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
        couponCode: Array.from(new Set(orders.map((o) => o.couponCode).filter(Boolean))).join(', ') || null,
        subtotal,
        discount,
        gstPercent,
        tax,
        roundOff,
        total: rounded,
        status: 'unpaid',
        items: {
          create: mergedItems.map((it) => ({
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
