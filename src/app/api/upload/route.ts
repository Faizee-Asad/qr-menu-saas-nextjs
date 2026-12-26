import { NextRequest, NextResponse } from 'next/server';
import { requireOwnerSession } from '@/lib/auth';
import { uploadImageFile } from '@/lib/storage';

export async function POST(req: NextRequest) {
  const user = await requireOwnerSession();
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'menu').replace(/[^a-z0-9_-]/gi, '') || 'menu';

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: 'Please select an image file.' }, { status: 422 });
    }

    const result = await uploadImageFile(file, `${user.restaurantId}/${folder}`);
    return NextResponse.json({ ok: true, url: result.url, storage: result.storage });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed.';
    return NextResponse.json({ ok: false, error: message }, { status: 422 });
  }
}
