import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { generateBillForOrder, generateCombinedBill, serializeBill } from '@/lib/billing';

const createSchema = z.object({
  orderId: z.number().int().positive().optional(),
  orderIds: z.array(z.number().int().positive()).optional(),
});

export async function GET(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const status = req.nextUrl.searchParams.get('status') || '';
  const where = {
    restaurantId: user.restaurantId,
    ...(status && ['unpaid', 'paid', 'void'].includes(status)
      ? { status: status as 'unpaid' | 'paid' | 'void' }
      : {}),
  };

  const bills = await prisma.bill.findMany({
    where,
    include: { items: true },
    orderBy: { id: 'desc' },
    take: 150,
  });

  return NextResponse.json({
    ok: true,
    bills: bills.map((b) => serializeBill(b)),
  });
}

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Invalid bill generation request.' }, { status: 422 });
  }

  try {
    const bill = parsed.data.orderIds?.length
      ? await generateCombinedBill(parsed.data.orderIds, user.restaurantId)
      : parsed.data.orderId
        ? await generateBillForOrder(parsed.data.orderId, user.restaurantId)
        : null;

    if (!bill) return NextResponse.json({ ok: false, error: 'Provide orderId or orderIds.' }, { status: 422 });
    return NextResponse.json({ ok: true, bill: serializeBill(bill) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Unable to generate bill.' }, { status: 400 });
  }
}
