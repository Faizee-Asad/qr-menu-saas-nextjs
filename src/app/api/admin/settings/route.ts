import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { recordAuditLog } from '@/lib/utils';

const PLAIN_KEYS = [
  'site_name',
  'support_email',
  'support_phone',
  'announcement_banner',
  'trial_days',
  'grace_days',
  'gst_percent',
  'smtp_host',
  'smtp_port',
  'smtp_user',
  'razorpay_key_id',
  'require_email_verification',
];
const SECRET_KEYS = ['smtp_pass', 'razorpay_key_secret', 'razorpay_webhook_secret'];

export async function POST(req: NextRequest) {
  const admin = await requireAdminSession();
  if (!admin) return NextResponse.json({ ok: false, error: 'Forbidden.' }, { status: 403 });

  const body = (await req.json()) as Record<string, string | boolean | undefined>;
  const ops = [];

  for (const key of PLAIN_KEYS) {
    if (body[key] !== undefined) {
      const value = key === 'require_email_verification' ? (body[key] ? '1' : '0') : String(body[key]).trim();
      ops.push(prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } }));
    }
  }

  for (const key of SECRET_KEYS) {
    const val = typeof body[key] === 'string' ? body[key].trim() : '';
    if (val !== '') {
      ops.push(prisma.setting.upsert({ where: { key }, update: { value: val }, create: { key, value: val } }));
    }
  }

  await prisma.$transaction(ops);
  await recordAuditLog('admin.settings_updated', admin.id, null);
  return NextResponse.json({ ok: true });
}
