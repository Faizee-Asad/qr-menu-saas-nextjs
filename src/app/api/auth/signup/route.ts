import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword, setSessionCookie } from '@/lib/auth';
import { checkRateLimit, getClientIp, getSetting, recordAuditLog, slugify } from '@/lib/utils';

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(190),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(100),
  restaurantName: z.string().trim().min(2, 'Restaurant name is required.').max(150),
  slug: z.string().trim().max(120).optional().or(z.literal('')),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const allowed = await checkRateLimit('signup', ip, 5, 600);
    if (!allowed) {
      return NextResponse.json({ ok: false, error: 'Too many signup attempts. Please try again later.' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid signup data.' }, { status: 422 });
    }

    const email = parsed.data.email.toLowerCase();
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ ok: false, error: 'An account with this email already exists.' }, { status: 409 });
    }

    let baseSlug = slugify(parsed.data.slug || parsed.data.restaurantName) || 'my-restaurant';
    let finalSlug = baseSlug;
    let suffix = 1;
    while (await prisma.restaurant.findUnique({ where: { slug: finalSlug } })) {
      finalSlug = `${baseSlug}-${suffix++}`;
    }

    const trialDaysRaw = await getSetting('trial_days', '14');
    const trialDays = Math.max(1, parseInt(trialDaysRaw, 10) || 14);
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + trialDays);

    const passwordHash = await hashPassword(parsed.data.password);
    const trialPlan = await prisma.plan.findUnique({ where: { slug: 'trial' } });

    const { user, restaurant } = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name: parsed.data.name,
          email,
          phone: parsed.data.phone || null,
          passwordHash,
          role: 'owner',
          status: 'active',
        },
      });

      const createdRestaurant = await tx.restaurant.create({
        data: {
          ownerId: createdUser.id,
          name: parsed.data.restaurantName,
          slug: finalSlug,
          phone: parsed.data.phone || null,
          whatsapp: parsed.data.phone || null,
          status: 'trial',
          trialEndsAt,
        },
      });

      await tx.user.update({
        where: { id: createdUser.id },
        data: { restaurantId: createdRestaurant.id },
      });

      if (trialPlan) {
        await tx.subscription.create({
          data: {
            restaurantId: createdRestaurant.id,
            planId: trialPlan.id,
            startsAt: new Date(),
            endsAt: trialEndsAt,
            status: 'active',
            billingCycle: 'monthly',
          },
        });
      }

      return { user: createdUser, restaurant: createdRestaurant };
    });

    await setSessionCookie({ uid: user.id, role: 'owner', rid: restaurant.id });
    await recordAuditLog('auth.signup', user.id, restaurant.id, { slug: restaurant.slug }, ip);

    return NextResponse.json({
      ok: true,
      redirect: '/app',
      restaurant: { id: restaurant.id, slug: restaurant.slug, name: restaurant.name },
    });
  } catch (err) {
    console.error('Signup error:', err);
    return NextResponse.json({ ok: false, error: 'Failed to create account.' }, { status: 500 });
  }
}
