import { prisma } from './prisma';

export interface PlanLimits {
  items: number;
  categories: number;
  tables: number;
}

export interface PlanFeatures {
  images?: boolean;
  variants_addons?: boolean;
  whatsapp_order?: boolean;
  analytics?: 'basic' | 'advanced';
  multi_language?: boolean;
  remove_branding?: boolean;
  custom_domain?: boolean;
}

export interface ResolvedPlan {
  id: number;
  name: string;
  slug: string;
  limits: PlanLimits;
  features: PlanFeatures;
}

export async function getCurrentPlan(restaurantId: number): Promise<ResolvedPlan> {
  const now = new Date();
  const sub = await prisma.subscription.findFirst({
    where: {
      restaurantId,
      status: 'active',
      endsAt: { gte: now },
    },
    include: { plan: true },
    orderBy: { endsAt: 'desc' },
  });

  const plan = sub?.plan ?? (await prisma.plan.findUnique({ where: { slug: 'trial' } }));

  if (!plan) {
    return {
      id: 0,
      name: 'Trial',
      slug: 'trial',
      limits: { items: 50, categories: 10, tables: 5 },
      features: {
        images: true,
        variants_addons: false,
        whatsapp_order: true,
        analytics: 'basic',
        multi_language: false,
        remove_branding: false,
        custom_domain: false,
      },
    };
  }

  return {
    id: plan.id,
    name: plan.name,
    slug: plan.slug,
    limits: (plan.limitsJson as unknown as PlanLimits) ?? { items: 50, categories: 10, tables: 5 },
    features: (plan.featuresJson as unknown as PlanFeatures) ?? {},
  };
}

export async function checkCategoryLimit(restaurantId: number, additional = 1) {
  const plan = await getCurrentPlan(restaurantId);
  const limit = Number(plan.limits.categories ?? 0);
  const current = await prisma.category.count({ where: { restaurantId } });
  if (limit === -1 || current + additional <= limit) {
    return { allowed: true, current, limit, message: '' };
  }
  return {
    allowed: false,
    current,
    limit,
    message: `Your ${plan.name} plan allows up to ${limit} categories. Please upgrade your plan to add more.`,
  };
}

export async function checkItemLimit(restaurantId: number, additional = 1) {
  const plan = await getCurrentPlan(restaurantId);
  const limit = Number(plan.limits.items ?? 0);
  const current = await prisma.item.count({ where: { restaurantId } });
  if (limit === -1 || current + additional <= limit) {
    return { allowed: true, current, limit, message: '' };
  }
  return {
    allowed: false,
    current,
    limit,
    message: `Your ${plan.name} plan allows up to ${limit} menu items. Please upgrade your plan to add more.`,
  };
}

export async function checkTableLimit(restaurantId: number, desiredTotal: number) {
  const plan = await getCurrentPlan(restaurantId);
  const limit = Number(plan.limits.tables ?? 0);
  const current = await prisma.diningTable.count({ where: { restaurantId } });
  if (limit === -1 || desiredTotal <= limit) {
    return { allowed: true, current, limit, message: '' };
  }
  return {
    allowed: false,
    current,
    limit,
    message: `Your ${plan.name} plan allows up to ${limit} table QR codes. Please upgrade your plan to add more.`,
  };
}

export function getSubscriptionState(restaurant: { status: string; trialEndsAt: Date | null }) {
  const now = Date.now();
  const trialEnd = restaurant.trialEndsAt?.getTime() ?? null;
  const trialDaysLeft = trialEnd ? Math.max(0, Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24))) : null;
  const isTrialExpired = restaurant.status === 'trial' && trialEnd !== null && trialEnd < now;
  const isAccessible =
    restaurant.status === 'active' || (restaurant.status === 'trial' && !isTrialExpired);
  return {
    status: isTrialExpired ? 'expired' : restaurant.status,
    trialDaysLeft,
    isAccessible,
    isTrialExpired,
  };
}
