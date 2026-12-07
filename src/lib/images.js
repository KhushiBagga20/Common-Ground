/* Shrink a picked photo before saving it, so profile pictures and covers stay small. */

/**
 * Resize an image file so its longest side is at most `maxSide`.
 * Returns a JPEG Blob. Throws if the file isn't a readable image.
 */
export async function shrinkImage(file, maxSide, quality = 0.85) {
  if (!file?.type?.startsWith('image/')) throw new Error('Pick an image file (JPG, PNG, WebP or GIF).');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("Couldn't read that image."))), 'image/jpeg', quality);
  });
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
