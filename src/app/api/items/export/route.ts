import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  const user = await requireOwnerSession();
  if (!user) return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });

  const items = await prisma.item.findMany({
    where: { restaurantId: user.restaurantId },
    include: { category: { select: { name: true } } },
    orderBy: [{ categoryId: 'asc' }, { sortOrder: 'asc' }],
  });

  const rows = [
    ['category', 'name', 'description', 'price', 'food_type', 'spice_level', 'is_active', 'is_soldout'].join(','),
    ...items.map((i) =>
      [
        csvCell(i.category.name),
        csvCell(i.name),
        csvCell(i.description || ''),
        Number(i.price),
        i.foodType,
        i.spiceLevel,
        i.isActive ? 1 : 0,
        i.isSoldout ? 1 : 0,
      ].join(',')
    ),
  ];

  return new NextResponse('\uFEFF' + rows.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="menu-items.csv"',
    },
  });
}
