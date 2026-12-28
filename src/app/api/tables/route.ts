import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { checkTableLimit } from '@/lib/plan-guard';
import { generateToken } from '@/lib/utils';

const schema = z.object({
  prefix: z.string().trim().max(30).default('Table'),
  tableType: z.enum(['table', 'family', 'parcel']).default('table'),
  count: z.number().int().min(1).max(100),
  startFrom: z.number().int().min(1).default(1),
});

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const tables = await prisma.diningTable.findMany({
    where: { restaurantId: user.restaurantId },
    orderBy: [{ tableType: 'asc' }, { id: 'asc' }],
  });
  return NextResponse.json({ ok: true, tables });
}

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: 'Invalid QR generation request.' }, { status: 422 });

  const currentCount = await prisma.diningTable.count({ where: { restaurantId: user.restaurantId } });
  const limitCheck = await checkTableLimit(user.restaurantId, currentCount + parsed.data.count);
  if (!limitCheck.allowed) {
    return NextResponse.json({ ok: false, error: limitCheck.message }, { status: 403 });
  }

  const created = await prisma.$transaction(
    Array.from({ length: parsed.data.count }, (_, idx) =>
      prisma.diningTable.create({
        data: {
          restaurantId: user.restaurantId,
          label: `${parsed.data.prefix} ${parsed.data.startFrom + idx}`,
          tableType: parsed.data.tableType,
          token: generateToken(8),
        },
      })
    )
  );

  return NextResponse.json({ ok: true, tables: created }, { status: 201 });
}
