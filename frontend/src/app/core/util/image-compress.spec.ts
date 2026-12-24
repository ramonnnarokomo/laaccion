import { carriesMetadata } from './image-compress';

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? Array.from(p, (c) => c.charCodeAt(0)) : p)));

describe('carriesMetadata', () => {
  it('detecta los datos ocultos de cada formato', () => {
    expect(carriesMetadata(bytes([0xff, 0xd8, 0xff, 0xe1, 0, 40], 'Exif\0\0', [1, 2, 3]))).toBe(true);
    expect(carriesMetadata(bytes([0xff, 0xd8, 0xff, 0xe1, 0, 40], 'http://ns.adobe.com/xap/1.0/\0'))).toBe(true);
    expect(carriesMetadata(bytes([0xff, 0xd8, 0xff, 0xed, 0, 40], 'Photoshop 3.0\0'))).toBe(true);
    expect(carriesMetadata(bytes([0x89], 'PNG\r\n', [0, 0, 0, 9], 'eXIf'))).toBe(true);
    expect(carriesMetadata(bytes('RIFF', [1, 0, 0, 0], 'WEBPVP8X', [0, 0], 'EXIF'))).toBe(true);
  });

  it('no salta con una imagen limpia ni con un parecido a medias', () => {
    expect(carriesMetadata(bytes([0xff, 0xd8, 0xff, 0xe0, 0, 16], 'JFIF\0', [1, 1, 0]))).toBe(false);
    expect(carriesMetadata(bytes('EEExi', [0], 'Exi'))).toBe(false);
    expect(carriesMetadata(new Uint8Array())).toBe(false);
  });
});
