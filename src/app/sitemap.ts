import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const routes: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/pricing`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/demo`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/signup`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${base}/login`, changeFrequency: 'monthly', priority: 0.5 },
  ];

  try {
    const restaurants = await prisma.restaurant.findMany({
      where: { status: { in: ['trial', 'active'] }, noindexEnabled: false },
      select: { slug: true, updatedAt: true },
      take: 500,
    });
    for (const r of restaurants) {
      routes.push({
        url: `${base}/m/${r.slug}`,
        lastModified: r.updatedAt,
        changeFrequency: 'daily',
        priority: 0.6,
      });
    }
  } catch {
    // Keep static routes if DB unreachable during build
  }

  return routes;
}
