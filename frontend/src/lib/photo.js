// Mirrors the limits enforced by the detection service, so problems show up before uploading.
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTO_PIXELS = 24_000_000;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_ACCEPT = PHOTO_TYPES.join(',');
export const PHOTO_REQUIREMENTS = 'JPEG, PNG or WebP, up to 10 MB and 24 megapixels';

export function checkPhotoFile(file) {
  const typeOk = file.type
    ? PHOTO_TYPES.includes(file.type)
    : /\.(jpe?g|png|webp)$/i.test(file.name || '');
  if (!typeOk) {
    return { title: "That file isn't a supported photo", message: `Choose a ${PHOTO_REQUIREMENTS}.` };
  }
  if (file.size === 0) {
    return { title: 'That file is empty', message: 'Choose a different photo.' };
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return {
      title: 'That photo is too large',
      message: `It is ${(file.size / (1024 * 1024)).toFixed(1)} MB and the limit is 10 MB. Choose a smaller photo.`,
    };
  }
  return null;
}

export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Pixel size as displayed, i.e. after the browser applies EXIF rotation. */
export function measureImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = src;
  });
}
