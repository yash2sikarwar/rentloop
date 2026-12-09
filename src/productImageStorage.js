import { supabase } from './supabase';

export const PRODUCT_IMAGE_BUCKET = 'product images';
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

const imageTypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function validateProductImageFile(file) {
  if (!file) return 'Choose an image file to upload.';
  if (!Object.hasOwn(imageTypes, file.type)) {
    return 'Choose a JPEG, PNG, or WebP image.';
  }
  if (file.size <= 0) return 'The selected image file is empty.';
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return 'The image must be 5 MB or smaller.';
  }
  return '';
}

export async function uploadProductImage(file, userId) {
  const validationError = validateProductImageFile(file);
  if (validationError) return { error: validationError, uploaded: false };

  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(userId || '')) {
    return { error: 'Your account session is invalid. Please sign in again.', uploaded: false };
  }

  const extension = imageTypes[file.type];
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;

  let uploadError;
  try {
    const result = await supabase.storage
      .from(PRODUCT_IMAGE_BUCKET)
      .upload(path, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });
    uploadError = result.error;
  } catch {
    return { error: 'The image could not be uploaded. Please try again.', uploaded: false };
  }

  if (uploadError) {
    return { error: 'The image could not be uploaded. Please try again.', uploaded: false };
  }

  try {
    const { data } = supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path);
    if (!data?.publicUrl) {
      return {
        error: 'The image was uploaded, but its public URL could not be created.',
        uploaded: true,
      };
    }

    return { publicUrl: data.publicUrl, uploaded: true };
  } catch {
    return {
      error: 'The image was uploaded, but its public URL could not be created.',
      uploaded: true,
    };
  }
}
