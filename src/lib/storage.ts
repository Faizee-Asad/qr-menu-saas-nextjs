import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import crypto from 'crypto';

const ALLOWED_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

export async function uploadImageFile(file: File, folder = 'menu'): Promise<{ url: string; storage: 's3' | 'inline' }> {
  const mime = file.type;
  const ext = ALLOWED_TYPES.get(mime);
  if (!ext) {
    throw new Error('Only JPG, PNG, WebP, or GIF images are allowed.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Image must be 3 MB or smaller.');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const bucket = process.env.S3_BUCKET || process.env.AWS_S3_BUCKET;
  const region = process.env.S3_REGION || process.env.AWS_REGION || 'ap-south-1';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;

  if (bucket) {
    const key = `uploads/${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const s3 = new S3Client({
      region,
      ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
    });

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: mime,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    const base = (process.env.S3_PUBLIC_BASE_URL || `https://${bucket}.s3.${region}.amazonaws.com`).replace(/\/+$/, '');
    return { url: `${base}/${key}`, storage: 's3' };
  }

  // Fallback for local testing or deployments without S3 configured yet:
  // Store compact data URL directly (or users can paste an external image URL)
  if (file.size > 1024 * 1024) {
    throw new Error('Without S3 configured, inline fallback images must be 1 MB or smaller. Configure S3_BUCKET for larger uploads or paste an image URL.');
  }
  return {
    url: `data:${mime};base64,${buffer.toString('base64')}`,
    storage: 'inline',
  };
}
