import crypto from 'crypto';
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

/**
 * Inspects Supabase Storage readiness for authorized admin sessions (never returns secrets).
 */
export async function GET(request: NextRequest) {
  const adminToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const { valid } = await verifyAdminSessionToken(adminToken);

  if (!valid) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized administrative access' },
      { status: 401 }
    );
  }

  const admin = getAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        bucket: BUCKET_NAME,
        error:
          'SUPABASE_SERVICE_ROLE_KEY is missing in server environment variables. Permanent Supabase Storage uploads require SUPABASE_SERVICE_ROLE_KEY on the server.',
      },
      { status: 200 }
    );
  }

  const { data: bucket, error: bucketError } = await admin.storage.getBucket(BUCKET_NAME);
  return NextResponse.json({
    success: true,
    configured: true,
    bucket: BUCKET_NAME,
    bucketExists: Boolean(bucket) && !bucketError,
    isPublic: Boolean(bucket?.public),
    error: bucketError?.message || null,
  });
}

/**
 * Server-side authenticated upload directly into Supabase Storage (`product-images` bucket).
 * Rejects cleanly if credentials, bucket, or Supabase Storage connectivity are unavailable.
 */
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

    const admin = getAdminClient();
    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Supabase Storage upload is not configured: SUPABASE_SERVICE_ROLE_KEY is missing from server environment variables (.env.local / Hostinger). Add SUPABASE_SERVICE_ROLE_KEY or use the Image URL tab.',
        },
        { status: 503 }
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

    // Verify bucket existence and auto-provision with public read access if missing
    const { data: existingBucket, error: bucketCheckError } =
      await admin.storage.getBucket(BUCKET_NAME);

    if (bucketCheckError || !existingBucket) {
      const { error: createBucketError } = await admin.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: MAX_FILE_BYTES,
        allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES),
      });

      if (
        createBucketError &&
        !createBucketError.message?.toLowerCase().includes('already exists')
      ) {
        return NextResponse.json(
          {
            success: false,
            error: `Supabase Storage bucket "${BUCKET_NAME}" unavailable: ${createBucketError.message}`,
          },
          { status: 502 }
        );
      }
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const ext = inferExtension(fileEntry.type, fileEntry.name);
    const safeName = sanitizeBaseName(fileEntry.name);
    const uniqueId = crypto.randomUUID().slice(0, 8);
    const objectPath = `${folder}/${Date.now()}-${uniqueId}-${safeName}.${ext}`;

    const { error: uploadError } = await admin.storage
      .from(BUCKET_NAME)
      .upload(objectPath, buffer, {
        contentType: fileEntry.type,
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        {
          success: false,
          error: `Supabase Storage upload failed: ${uploadError.message}`,
        },
        { status: 502 }
      );
    }

    const {
      data: { publicUrl },
    } = admin.storage.from(BUCKET_NAME).getPublicUrl(objectPath);

    if (!publicUrl) {
      return NextResponse.json(
        {
          success: false,
          error: 'Image uploaded but could not resolve public CDN URL from Supabase Storage.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      storage: 'supabase',
      bucket: BUCKET_NAME,
      path: objectPath,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Unexpected error during image upload.',
      },
      { status: 500 }
    );
  }
}
