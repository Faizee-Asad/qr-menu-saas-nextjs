import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { prisma } from './prisma';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function formatCurrency(amount: number, symbol = '₹', position: 'before' | 'after' = 'before'): string {
  const formatted = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return position === 'after' ? `${formatted}${symbol}` : `${symbol}${formatted}`;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 45);
  return req.headers.get('x-real-ip')?.trim().slice(0, 45) || '127.0.0.1';
}

export function detectDevice(userAgent: string | null): 'mobile' | 'tablet' | 'desktop' | 'other' {
  const ua = (userAgent || '').toLowerCase();
  if (!ua) return 'other';
  if (ua.includes('ipad') || ua.includes('tablet') || (ua.includes('android') && !ua.includes('mobile'))) {
    return 'tablet';
  }
  if (ua.includes('mobi') || ua.includes('iphone') || ua.includes('android')) {
    return 'mobile';
  }
  if (ua.includes('windows') || ua.includes('macintosh') || ua.includes('linux')) {
    return 'desktop';
  }
  return 'other';
}

export function generateToken(bytes = 12): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function getBaseUrl(req?: NextRequest): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  if (req) {
    const proto = req.headers.get('x-forwarded-proto') || 'http';
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || 'localhost:3000';
    return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}

export async function getSetting(key: string, fallback = ''): Promise<string> {
  try {
    const row = await prisma.setting.findUnique({ where: { key } });
    return row?.value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value ?? '';
  }
  return map;
}

export async function recordAuditLog(
  action: string,
  userId: number | null,
  restaurantId: number | null,
  meta?: Record<string, unknown>,
  ip?: string | null
) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        userId,
        restaurantId,
        metaJson: meta ? (meta as object) : undefined,
        ip: ip ?? null,
      },
    });
  } catch {
    // Non-fatal
  }
}

export async function checkRateLimit(rateKey: string, ip: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const now = new Date();
    const existing = await prisma.rateLimit.findUnique({
      where: { rateKey_ip: { rateKey, ip } },
    });

    if (!existing) {
      await prisma.rateLimit.create({
        data: { rateKey, ip, attempts: 1, windowStart: now },
      });
      return true;
    }

    const elapsedSec = (now.getTime() - existing.windowStart.getTime()) / 1000;
    if (elapsedSec > windowSeconds) {
      await prisma.rateLimit.update({
        where: { id: existing.id },
        data: { attempts: 1, windowStart: now },
      });
      return true;
    }

    if (existing.attempts >= max) {
      return false;
    }

    await prisma.rateLimit.update({
      where: { id: existing.id },
      data: { attempts: { increment: 1 } },
    });
    return true;
  } catch {
    return true;
  }
}

export function isCategoryVisibleNow(availableFrom: string | null, availableTo: string | null): boolean {
  if (!availableFrom || !availableTo) return true;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const cur = `${hh}:${mm}:${ss}`;
  const from = availableFrom.length === 5 ? `${availableFrom}:00` : availableFrom;
  const to = availableTo.length === 5 ? `${availableTo}:00` : availableTo;
  return from <= to ? cur >= from && cur <= to : cur >= from || cur <= to;
}
