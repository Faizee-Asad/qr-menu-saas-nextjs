import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentPlan, getSubscriptionState } from '@/lib/plan-guard';
import { isCategoryVisibleNow } from '@/lib/utils';
import { PublicMenuClient } from '@/components/PublicMenuClient';
import type { PublicMenuCategory, PublicRestaurant } from '@/lib/demo-data';

export const dynamic = 'force-dynamic';

export default async function PublicMenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ t?: string; mode?: string }>;
}) {
  const { slug } = await params;
  const { t, mode } = await searchParams;

  const restaurant = await prisma.restaurant.findUnique({ where: { slug: slug.toLowerCase() } });
  if (!restaurant) notFound();

  const subState = getSubscriptionState(restaurant);
  if (!subState.isAccessible) {
    return (
      <div className="unavailable-wrap" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
        <div className="card" style={{ maxWidth: 440, textAlign: 'center' }}>
          <h1>{restaurant.name}</h1>
          <p style={{ color: '#b91c1c', fontWeight: 700 }}>Menu Temporarily Unavailable</p>
          <p className="muted-text">This restaurant&apos;s digital menu is currently paused. Please ask staff for assistance.</p>
          <div style={{ marginTop: '1.25rem' }}>
            <Link href="/" className="btn btn-outline btn-sm">Powered by MenuQR SaaS</Link>
          </div>
        </div>
      </div>
    );
  }

  let tableId: number | null = null;
  let tableLabel = '';
  let initialOrderMode: 'dine_in' | 'takeaway' | 'delivery' =
    mode === 'takeaway' || mode === 'parcel' ? 'takeaway' : mode === 'delivery' ? 'delivery' : 'dine_in';
  if (t) {
    const table = await prisma.diningTable.findFirst({
      where: { restaurantId: restaurant.id, OR: [{ token: t }, { label: t }] },
    });
    if (table) {
      tableId = table.id;
      tableLabel = table.label;
      if (table.tableType === 'parcel') {
        initialOrderMode = 'takeaway';
      }
    } else {
      tableLabel = t.slice(0, 30);
    }
  }

  const [plan, rawCats, reviewAgg] = await Promise.all([
    getCurrentPlan(restaurant.id),
    prisma.category.findMany({
      where: { restaurantId: restaurant.id, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        items: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
          include: {
            variants: { orderBy: { sortOrder: 'asc' } },
            addonGroups: {
              include: {
                group: { include: { addons: { orderBy: { id: 'asc' } } } },
              },
            },
          },
        },
      },
    }),
    prisma.review.aggregate({
      where: { restaurantId: restaurant.id },
      _avg: { rating: true },
      _count: { rating: true },
    }),
  ]);

  const categories: PublicMenuCategory[] = rawCats
    .filter((c) => isCategoryVisibleNow(c.availableFrom, c.availableTo) && c.items.length > 0)
    .map((c) => ({
      id: c.id,
      name: c.name,
      nameAlt: c.nameAlt,
      items: c.items.map((i) => ({
        id: i.id,
        categoryId: i.categoryId,
        name: i.name,
        nameAlt: i.nameAlt,
        description: i.description,
        descriptionAlt: i.descriptionAlt,
        price: Number(i.price),
        image: i.image,
        foodType: i.foodType,
        spiceLevel: i.spiceLevel,
        tags: Array.isArray(i.tagsJson) ? (i.tagsJson as string[]) : [],
        isSoldout: i.isSoldout,
        variants: i.variants.map((v) => ({ id: v.id, label: v.label, price: Number(v.price) })),
        addonGroups: i.addonGroups.map((link) => ({
          id: link.group.id,
          name: link.group.name,
          minSelect: link.group.minSelect,
          maxSelect: link.group.maxSelect,
          addons: link.group.addons.map((a) => ({ id: a.id, name: a.name, price: Number(a.price) })),
        })),
      })),
    }));

  const showLangSwitch = Boolean(
    plan.features.multi_language &&
      categories.some((c) => c.nameAlt || c.items.some((i) => i.nameAlt || i.descriptionAlt))
  );

  const pubRestaurant: PublicRestaurant = {
    id: restaurant.id,
    name: restaurant.name,
    slug: restaurant.slug,
    logo: restaurant.logo,
    coverImage: restaurant.coverImage,
    tagline: restaurant.tagline,
    address: restaurant.address,
    phone: restaurant.phone,
    whatsapp: restaurant.whatsapp,
    mapsUrl: restaurant.mapsUrl,
    wifiName: restaurant.wifiName,
    wifiPass: restaurant.wifiPass,
    currencySymbol: restaurant.currencySymbol,
    currencyPosition: restaurant.currencyPosition,
    taxLabel: restaurant.taxLabel,
    serviceChargeNote: restaurant.serviceChargeNote,
    theme: restaurant.theme,
    primaryColor: restaurant.primaryColor,
    font: restaurant.font,
    whatsappOrderEnabled: restaurant.whatsappOrderEnabled,
    callWaiterEnabled: restaurant.callWaiterEnabled,
    defaultLang: restaurant.defaultLang,
    noindexEnabled: restaurant.noindexEnabled,
    promoBanner: restaurant.promoBanner,
    gstPercent: Number(restaurant.gstPercent),
    avgRating: reviewAgg._avg.rating,
    reviewCount: reviewAgg._count.rating,
  };

  return (
    <PublicMenuClient
      restaurant={pubRestaurant}
      categories={categories}
      tableId={tableId}
      tableLabel={tableLabel}
      initialOrderMode={initialOrderMode}
      showLangSwitch={showLangSwitch}
      removeBranding={Boolean(plan.features.remove_branding)}
    />
  );
}
