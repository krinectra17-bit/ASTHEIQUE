import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/lib/admin/auth';
import { getAdminClient } from '@/lib/supabase/admin';

const BUCKET_NAME = 'product-images';
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FOLDERS = new Set(['products', 'categories', 'banners']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);

function inferExtension(mimeType: string, fileName: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
  };
  if (map[mimeType]) return map[mimeType];
  const ext = fileName.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return ext || 'webp';
}

function sanitizeBaseName(fileName: string): string {
  const raw = fileName.replace(/\.[^.]+$/, '').toLowerCase();
  const cleaned = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 48) || 'product-photo';
}

export async function POST(request: NextRequest) {
  try {
    const adminToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const { valid } = await verifyAdminSessionToken(adminToken);

    if (!valid) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized administrative access' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get('file');
    const rawFolder = String(formData.get('folder') || 'products').toLowerCase().trim();
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'products';

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { success: false, error: 'Please select a valid image file to upload.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(fileEntry.type)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unsupported image format. Please choose a JPG, PNG, WebP, AVIF, or GIF image.',
        },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0 || fileEntry.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'Image file must be under 5 MB.',
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const admin = getAdminClient();

    if (admin) {
      try {
        const { error: bucketCheckError } = await admin.storage.getBucket(BUCKET_NAME);
        if (bucketCheckError) {
          await admin.storage.createBucket(BUCKET_NAME, {
            public: true,
            fileSizeLimit: MAX_FILE_BYTES,
          });
        }

        const ext = inferExtension(fileEntry.type, fileEntry.name);
        const safeName = sanitizeBaseName(fileEntry.name);
        const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}.${ext}`;

        const { error: uploadError } = await admin.storage
          .from(BUCKET_NAME)
          .upload(objectPath, buffer, {
            contentType: fileEntry.type,
            cacheControl: '31536000',
            upsert: false,
          });

        if (!uploadError) {
          const {
            data: { publicUrl },
          } = admin.storage.from(BUCKET_NAME).getPublicUrl(objectPath);

          if (publicUrl) {
            return NextResponse.json({
              success: true,
              url: publicUrl,
              storage: 'supabase',
            });
          }
        }
      } catch {
        // Fall through cleanly to preview inline mode if cloud storage is paused or unreachable
      }
    }

    // Fallback: encode compressed upload as inline data URL so gallery uploads work seamlessly even offline
    const base64 = buffer.toString('base64');
    const dataUrl = `data:${fileEntry.type};base64,${base64}`;

    return NextResponse.json({
      success: true,
      url: dataUrl,
      storage: 'inline-fallback',
      warning:
        'Cloud storage is currently unavailable (Supabase paused or SUPABASE_SERVICE_ROLE_KEY missing). Image attached for session preview.',
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to upload product image.',
      },
      { status: 500 }
    );
  }
}
