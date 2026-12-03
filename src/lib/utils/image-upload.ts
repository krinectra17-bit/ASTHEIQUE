export interface UploadedProductImageResult {
  url: string;
  storage: 'supabase' | 'inline-fallback';
  warning?: string;
}

const MAX_DIMENSION_PX = 1200;
const TARGET_QUALITY = 0.84;

function replaceExtension(name: string, nextExt: string): string {
  const base = name.replace(/\.[^.]+$/, '') || 'product-photo';
  return `${base}.${nextExt}`;
}

/**
 * Downscales and compresses large gallery photos in the browser before uploading
 * so mobile camera images stay crisp, lightweight, and within serverless payload limits.
 */
export async function optimizeGalleryImage(file: File): Promise<File> {
  if (
    typeof window === 'undefined' ||
    file.type === 'image/gif' ||
    file.type === 'image/svg+xml' ||
    file.size < 180 * 1024
  ) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Image load failed'));
        image.src = objectUrl;
      });

      const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(img.width, img.height));
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((result) => resolve(result), 'image/webp', TARGET_QUALITY)
      );

      if (!blob || blob.size >= file.size) {
        return file;
      }

      return new File([blob], replaceExtension(file.name, 'webp'), {
        type: 'image/webp',
        lastModified: Date.now(),
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

/**
 * Uploads a single gallery image file to `/api/admin/upload-image`.
 */
export async function uploadAdminProductImage(file: File): Promise<UploadedProductImageResult> {
  const optimized = await optimizeGalleryImage(file);
  const body = new FormData();
  body.append('file', optimized);

  const response = await fetch('/api/admin/upload-image', {
    method: 'POST',
    body,
  });

  const payload = await response.json();
  if (!response.ok || !payload.success || !payload.url) {
    throw new Error(payload.error || 'Could not upload selected image.');
  }

  return {
    url: payload.url,
    storage: payload.storage || 'supabase',
    warning: payload.warning,
  };
}
