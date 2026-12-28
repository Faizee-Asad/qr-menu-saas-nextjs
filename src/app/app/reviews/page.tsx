import { prisma } from '@/lib/prisma';
import { requireOwnerSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ReviewsPage() {
  const user = await requireOwnerSession();
  if (!user) return null;

  const [reviews, agg] = await Promise.all([
    prisma.review.findMany({ where: { restaurantId: user.restaurantId }, orderBy: { id: 'desc' }, take: 100 }),
    prisma.review.aggregate({ where: { restaurantId: user.restaurantId }, _avg: { rating: true }, _count: { rating: true } }),
  ]);

  return (
    <div className="settings-form">
      <div className="page-head-row">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.65rem' }}>Guest Reviews &amp; Ratings</h1>
          <p className="muted-text">Feedback submitted straight from your digital QR menu.</p>
        </div>
        <div className="card" style={{ padding: '0.6rem 1.1rem' }}>
          <strong>⭐ {(agg._avg.rating ?? 0).toFixed(1)}</strong> <span className="muted-text">({agg._count.rating} reviews)</span>
        </div>
      </div>
      <div className="card">
        {reviews.length === 0 ? (
          <p className="muted-text">No guest feedback yet.</p>
        ) : (
          <div className="items-list">
            {reviews.map((r) => (
              <div key={r.id} className="mini-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{r.guestName || 'Anonymous Guest'}</strong>
                  <span>{'⭐'.repeat(r.rating)}</span>
                </div>
                {r.comment && <p style={{ margin: '0.4rem 0 0', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>{r.comment}</p>}
                <div className="muted-text" style={{ fontSize: '0.75rem', marginTop: 4 }}>{r.createdAt.toLocaleString('en-IN')}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
