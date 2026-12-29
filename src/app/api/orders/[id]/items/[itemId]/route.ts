import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { recordAuditLog } from '@/lib/utils';

const schema = z.object({
  qty: z.number().int().min(0).max(99),
  reason: z.string().trim().max(120).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const { id: rawOrderId, itemId: rawItemId } = await params;
  const orderId = Number(rawOrderId);
  const itemId = Number(rawItemId);

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Quantity must be between 0 and 99.' }, { status: 422 });
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, restaurantId: user.restaurantId },
    include: {
      items: true,
      tableSession: { select: { status: true, bill: { select: { id: true, billNo: true, status: true } } } },
      bill: { select: { id: true, billNo: true, status: true } },
      restaurant: { select: { gstPercent: true } },
    },
  });
  if (!order) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });

  // Strict step-by-step locking:
  // 1. Cancelled orders cannot be edited
  if (order.status === 'cancelled') {
    return NextResponse.json({ ok: false, error: 'Cancelled orders cannot be modified.' }, { status: 400 });
  }
  // 2. Any linked bill (direct or via tableSession) locks the order
  const linkedBill = order.bill ?? order.tableSession?.bill ?? null;
  if (linkedBill) {
    const msg =
      linkedBill.status === 'paid'
        ? `Bill ${linkedBill.billNo} is already PAID and permanently locked.`
        : linkedBill.status === 'void'
          ? `Bill ${linkedBill.billNo} is voided and locked.`
          : `Bill ${linkedBill.billNo} is already generated. Please adjust quantity on that bill instead.`;
    return NextResponse.json({ ok: false, error: msg }, { status: 400 });
  }
  // 3. Closed table tab locks all its rounds
  if (order.tableSession?.status === 'billed') {
    return NextResponse.json(
      { ok: false, error: 'This table tab is already billed and locked.' },
      { status: 400 }
    );
  }
  // 4. Completed standalone order (served with no open table tab) cannot be edited retroactively
  if (order.status === 'served' && order.tableSession?.status !== 'open') {
    return NextResponse.json(
      { ok: false, error: 'Completed orders without an open table tab are locked.' },
      { status: 400 }
    );
  }

  const target = order.items.find((it) => it.id === itemId);
  if (!target) return NextResponse.json({ ok: false, error: 'Order item not found.' }, { status: 404 });

  const oldQty = target.qty;
  const newQty = parsed.data.qty;
  const diff = oldQty - newQty; // positive means returned
  const newReturnedQty = diff > 0 ? target.returnedQty + diff : Math.max(0, target.returnedQty + diff);
  const newLineTotal = Math.round(newQty * Number(target.unitPrice) * 100) / 100;
  const reason = parsed.data.reason?.trim() || (diff > 0 ? 'Unopened Return' : target.returnReason);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.orderItem.update({
      where: { id: target.id },
      data: {
        qty: newQty,
        returnedQty: newReturnedQty,
        returnReason: reason || null,
        lineTotal: newLineTotal,
      },
    });

    const allItems = await tx.orderItem.findMany({ where: { orderId: order.id } });
    const subtotal = Math.round(allItems.reduce((s, it) => s + Number(it.lineTotal), 0) * 100) / 100;
    const totalActiveQty = allItems.reduce((s, it) => s + it.qty, 0);
    const discount = Math.min(subtotal, Number(order.discount));
    const gstPct = Math.max(0, Number(order.restaurant.gstPercent ?? 5));
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * (gstPct / 100) * 100) / 100;
    const total = Math.round((taxable + tax) * 100) / 100;

    return tx.order.update({
      where: { id: order.id },
      data: {
        subtotal,
        discount,
        tax,
        total,
        ...(totalActiveQty === 0 ? { status: 'cancelled' } : {}),
      },
      include: { items: true },
    });
  });

  await recordAuditLog(
    diff > 0 ? 'order.item_returned' : 'order.item_adjusted',
    user.id,
    user.restaurantId,
    { orderId, itemId, name: target.name, oldQty, newQty, reason: reason || null }
  );

  return NextResponse.json({
    ok: true,
    order: {
      ...updated,
      subtotal: Number(updated.subtotal),
      discount: Number(updated.discount),
      tax: Number(updated.tax),
      total: Number(updated.total),
      items: updated.items.map((it) => ({
        ...it,
        unitPrice: Number(it.unitPrice),
        lineTotal: Number(it.lineTotal),
      })),
    },
  });
}
