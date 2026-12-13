import { detectImageType, mediaFileExt } from './image-type.js';

const bytes = (...values: number[]) => Uint8Array.from(values);
const latin1 = (text: string) => Uint8Array.from(Buffer.from(text, 'latin1'));

describe('detectImageType', () => {
  it.each([
    ['jpg', bytes(0xff, 0xd8, 0xff, 0xe0, 0x00)],
    ['png', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00)],
    ['gif', latin1('GIF89a...')],
    ['webp', latin1('RIFF\x24\x00\x00\x00WEBPVP8 ')],
  ])('reconoce %s por sus primeros bytes', (ext, data) => {
    expect(detectImageType(data)).toBe(ext);
  });

  it.each([
    ['un SVG (texto) aunque diga ser imagen', latin1('<svg onload=alert(1)>')],
    ['un RIFF que no es WebP (WAV)', latin1('RIFF\x24\x00\x00\x00WAVEfmt ')],
    ['un PNG truncado', bytes(0x89, 0x50, 0x4e)],
    ['un archivo vacío', bytes()],
  ])('rechaza %s', (_, data) => {
    expect(detectImageType(data)).toBeNull();
  });
});

describe('mediaFileExt', () => {
  it('acepta solo nombres uuid.ext generados por el almacenamiento', () => {
    expect(mediaFileExt('0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.webp')).toBe(
      'webp',
    );
  });

  it.each([
    '../secrets.txt',
    '..%2F..%2Fetc%2Fpasswd',
    '0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.svg',
    '0B8F2A52-6F1E-4C3A-9B1D-2F6E8A1C4D5E.png',
    '0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png/../x',
    'nested/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
  ])('rechaza %s', (name) => {
    expect(mediaFileExt(name)).toBeNull();
  });
});
