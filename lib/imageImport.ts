export function validImageSize(width: number, height: number) {
  return width > 0 && height > 0 && width <= 16384 && height <= 16384 && width * height <= 24000000;
}

// Reject oversized headers before allocating a bitmap.
export function supportedImage(bytes: DataView) {
  if (bytes.byteLength < 24) return false;
  if (bytes.getUint32(0) === 0x89504e47 && bytes.getUint32(4) === 0x0d0a1a0a &&
      bytes.getUint32(12) === 0x49484452) return validImageSize(bytes.getUint32(16), bytes.getUint32(20));
  if (bytes.getUint16(0) !== 0xffd8) return false;
  let i = 2;
  while (i + 9 < bytes.byteLength && bytes.getUint8(i++) === 255) {
    while (i < bytes.byteLength && bytes.getUint8(i) === 255) i++;
    if (i + 8 > bytes.byteLength) break;
    const type = bytes.getUint8(i++);
    const length = bytes.getUint16(i);
    if (length < 2 || i + length > bytes.byteLength || type === 0xda) return false;
    if ([0xc0, 0xc1, 0xc2].includes(type)) {
      return length >= 8 && validImageSize(bytes.getUint16(i + 5), bytes.getUint16(i + 3));
    }
    i += length;
  }
  return false;
}

export async function cleanImage(file: Blob): Promise<Blob> {
  if (file.size > 20 * 1024 * 1024 || !supportedImage(new DataView(await file.arrayBuffer()))) {
    throw new Error('Invalid image');
  }
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    if (!validImageSize(bitmap.width, bitmap.height)) throw new Error('Image too large');
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob({ type: 'image/png' });
  } finally { bitmap.close(); }
}
