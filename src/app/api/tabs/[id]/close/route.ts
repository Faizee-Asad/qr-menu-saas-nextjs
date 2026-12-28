import { NextRequest, NextResponse } from 'next/server';
import { requireOwnerSession } from '@/lib/auth';
import { closeTableSessionAndGenerateBill, serializeBill } from '@/lib/billing';

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  const id = Number((await params).id);

  try {
    const bill = await closeTableSessionAndGenerateBill(id, user.restaurantId);
    return NextResponse.json({ ok: true, bill: serializeBill(bill) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to close table tab.' },
      { status: 400 }
    );
  }
}
