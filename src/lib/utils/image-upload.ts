export interface UploadedImageResult {
  url: string;
  storage: 'supabase';
  path?: string;
}

const MAX_CLIENT_UPLOAD_DIMENSION = 1400;
const TARGET_UPLOAD_MIME = 'image/webp';

/**
 * Compresses large phone camera photos in-browser before multipart upload
 * while preserving aspect ratio and clean quality for storefront rendering.
 */
async function compressImageForUpload(file: File): Promise<File> {
  if (typeof window === 'undefined' || file.size <= 450 * 1024 || file.type === 'image/gif') {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          MAX_CLIENT_UPLOAD_DIMENSION / Math.max(img.width || 1, img.height || 1)
        );
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const cleanBase = file.name.replace(/\.[^.]+$/, '') || 'image';
            resolve(
              new File([blob], `${cleanBase}.webp`, {
                type: TARGET_UPLOAD_MIME,
              })
            );
          },
          TARGET_UPLOAD_MIME,
          0.84
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * Permanently uploads an image via the server-side admin storage route.
 * Throws an actionable error if cloud storage is unavailable (never silently falls back to inline preview URLs).
 */
export async function uploadAdminProductImage(
  file: File,
  folder: 'products' | 'categories' | 'banners' = 'products'
): Promise<UploadedImageResult> {
  const preparedFile = await compressImageForUpload(file);

  const formData = new FormData();
  formData.append('file', preparedFile);
  formData.append('folder', folder);

  const response = await fetch('/api/admin/upload-image', {
    method: 'POST',
    body: formData,
  });

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    throw new Error('Server returned an unexpected response while uploading image.');
  }

  if (
    !response.ok ||
    !data?.success ||
    data?.storage !== 'supabase' ||
    typeof data?.url !== 'string' ||
    data.url.startsWith('data:')
  ) {
    throw new Error(
      data?.error ||
        'Image upload failed: permanent cloud storage is unavailable.'
    );
  }

  return {
    url: data.url,
    storage: 'supabase',
    path: data.path,
  };
}
