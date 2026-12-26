import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';
import { ItemsClient } from '@/components/ItemsClient';

export const dynamic = 'force-dynamic';

export default async function ItemsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const [restaurant, categories, addonGroups, items] = await Promise.all([
    prisma.restaurant.findUniqueOrThrow({ where: { id: user.restaurantId }, select: { currencySymbol: true } }),
    prisma.category.findMany({ where: { restaurantId: user.restaurantId }, select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.addonGroup.findMany({ where: { restaurantId: user.restaurantId }, select: { id: true, name: true }, orderBy: { id: 'asc' } }),
    prisma.item.findMany({
      where: { restaurantId: user.restaurantId },
      include: {
        category: { select: { name: true } },
        variants: { orderBy: { sortOrder: 'asc' } },
        addonGroups: { select: { groupId: true } },
      },
      orderBy: [{ categoryId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    }),
  ]);

  return (
    <ItemsClient
      currencySymbol={restaurant.currencySymbol}
      categories={categories}
      addonGroups={addonGroups}
      initialItems={items.map((i) => ({
        id: i.id,
        categoryId: i.categoryId,
        categoryName: i.category.name,
        name: i.name,
        nameAlt: i.nameAlt,
        description: i.description,
        descriptionAlt: i.descriptionAlt,
        price: Number(i.price),
        image: i.image,
        foodType: i.foodType,
        spiceLevel: i.spiceLevel,
        tags: Array.isArray(i.tagsJson) ? (i.tagsJson as string[]) : [],
        isActive: i.isActive,
        isSoldout: i.isSoldout,
        variants: i.variants.map((v) => ({ label: v.label, price: Number(v.price) })),
        addonGroupIds: i.addonGroups.map((g) => g.groupId),
      }))}
    />
  );
}
