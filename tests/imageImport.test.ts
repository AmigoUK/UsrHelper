import { expect, it } from 'vitest';
import { supportedImage, validImageSize } from '../lib/imageImport';

it('limits dimensions and total decoded pixels', () => {
  expect(validImageSize(6000, 4000)).toBe(true);
  expect(validImageSize(6001, 4000)).toBe(false);
  expect(validImageSize(1, 20000)).toBe(false);
  expect(validImageSize(0, 1)).toBe(false);
});

it('reads JPEG and PNG sizes without decoding malformed segments', () => {
  const header = new DataView(new ArrayBuffer(32));
  expect(supportedImage(header)).toBe(false);
  header.setUint32(0, 0xffd8ffc2);
  header.setUint16(4, 12);
  header.setUint16(7, 100);
  header.setUint16(9, 120);
  expect(supportedImage(header)).toBe(true);
  header.setUint16(4, 60000);
  expect(supportedImage(header)).toBe(false);
  header.setUint32(0, 0x89504e47);
  header.setUint32(4, 0x0d0a1a0a);
  header.setUint32(12, 0x49484452);
  header.setUint32(16, 100);
  header.setUint32(20, 300);
  expect(supportedImage(header)).toBe(true);
  header.setUint32(20, 50000);
  expect(supportedImage(header)).toBe(false);
});
