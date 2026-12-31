import type * as THREE from 'three';

// Kept separate from Vue and the asset loaders so shader adapters can query
// backing state without importing the UI or creating a loader cycle.
const tracked = new WeakSet<THREE.Texture>();
const disposed = new WeakSet<THREE.Texture>();
const closed = new WeakSet<object>();
let uploaded = new WeakSet<THREE.Texture>();
let uploadedSources = new WeakSet<object>();

export function trackTextureLifetime<T extends THREE.Texture>(texture: T): T {
  if (!tracked.has(texture)) {
    tracked.add(texture);
    texture.addEventListener('dispose', () => {
      disposed.add(texture);
      uploaded.delete(texture);
    });
  }
  return texture;
}
export function markTextureUploaded(texture: THREE.Texture) {
  trackTextureLifetime(texture);
  if (!disposed.has(texture)) {
    uploaded.add(texture);
    if (texture.source) uploadedSources.add(texture.source);
  }
}
export function clearTextureUploaded(texture: THREE.Texture) {
  uploaded.delete(texture);
}
export function isTextureUploaded(texture: THREE.Texture) {
  return uploaded.has(texture) || Boolean(texture.source && uploadedSources.has(texture.source));
}
export function resetUploadedTextures() {
  uploaded = new WeakSet<THREE.Texture>();
  uploadedSources = new WeakSet<object>();
}
export function closeTextureBitmap(bitmap: ImageBitmap) {
  if (closed.has(bitmap)) return;
  closed.add(bitmap);
  bitmap.close();
}
export function getTextureBackingState(texture: THREE.Texture) {
  trackTextureLifetime(texture);
  if (disposed.has(texture)) return 'disposed';
  if ((texture as THREE.CompressedTexture).isCompressedTexture) return 'compressed';
  if ((texture as THREE.DataTexture).isDataTexture) return 'data';
  const image = texture.image;
  if (image && typeof image === 'object' && closed.has(image)) return 'closed';
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap)
    return image.width && image.height ? 'bitmap' : 'closed';
  if ((texture as THREE.CanvasTexture).isCanvasTexture ||
      (typeof HTMLCanvasElement !== 'undefined' && image instanceof HTMLCanvasElement)) return 'canvas';
  return image ? 'image' : 'pending';
}
export function canReuploadTexture(texture: THREE.Texture) {
  const state = getTextureBackingState(texture);
  return state !== 'closed' && state !== 'disposed';
}
export function canMutateTextureAnisotropy(texture: THREE.Texture) {
  if (!canReuploadTexture(texture)) return false;
  if (texture.userData?.fixedSpriteSampling) return false;
  if ((texture as THREE.CompressedTexture).isCompressedTexture && isTextureUploaded(texture)) return false;
  return true;
}
