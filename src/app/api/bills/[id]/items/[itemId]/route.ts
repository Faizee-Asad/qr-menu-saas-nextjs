import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { calcRoundOff, serializeBill } from '@/lib/billing';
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

  const { id: rawBillId, itemId: rawItemId } = await params;
  const billId = Number(rawBillId);
  const itemId = Number(rawItemId);

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Quantity must be between 0 and 99.' }, { status: 422 });
  }

  const bill = await prisma.bill.findFirst({
    where: { id: billId, restaurantId: user.restaurantId },
    include: { items: true },
  });
  if (!bill) return NextResponse.json({ ok: false, error: 'Bill not found.' }, { status: 404 });

  if (bill.status !== 'unpaid') {
    return NextResponse.json(
      { ok: false, error: 'Only unpaid bills can be adjusted. Paid/void bills are locked.' },
      { status: 400 }
    );
  }

  const target = bill.items.find((it) => it.id === itemId);
  if (!target) return NextResponse.json({ ok: false, error: 'Bill item not found.' }, { status: 404 });

  const oldQty = target.qty;
  const newQty = parsed.data.qty;
  const diff = oldQty - newQty;
  const newReturnedQty = diff > 0 ? target.returnedQty + diff : Math.max(0, target.returnedQty + diff);
  const newLineTotal = Math.round(newQty * Number(target.unitPrice) * 100) / 100;
  const reason = parsed.data.reason?.trim() || (diff > 0 ? 'Unopened Return' : target.returnReason);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.billItem.update({
      where: { id: target.id },
      data: {
        qty: newQty,
        returnedQty: newReturnedQty,
        returnReason: reason || null,
        lineTotal: newLineTotal,
      },
    });

    const allItems = await tx.billItem.findMany({ where: { billId: bill.id }, orderBy: { id: 'asc' } });
    const subtotal = Math.round(allItems.reduce((s, it) => s + Number(it.lineTotal), 0) * 100) / 100;
    const discount = Math.min(subtotal, Number(bill.discount));
    const gstPercent = Math.max(0, Number(bill.gstPercent));
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * (gstPercent / 100) * 100) / 100;
    const { roundOff, rounded } = calcRoundOff(taxable + tax);

    return tx.bill.update({
      where: { id: bill.id },
      data: { subtotal, discount, tax, roundOff, total: rounded },
      include: {
        items: { orderBy: { id: 'asc' } },
        restaurant: {
          select: { name: true, address: true, phone: true, logo: true, gstNumber: true, upiId: true, currencySymbol: true },
        },
      },
    });
  });

  await recordAuditLog(
    diff > 0 ? 'bill.item_returned' : 'bill.item_adjusted',
    user.id,
    user.restaurantId,
    { billId, billNo: bill.billNo, itemId, name: target.name, oldQty, newQty, reason: reason || null }
  );

  return NextResponse.json({ ok: true, bill: serializeBill(updated) });
}
