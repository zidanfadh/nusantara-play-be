import { readUploadsConfig } from '../../../config/uploads.config';
import { matchesSignature } from '../../storage/file-signature';
import {
  pendingKey,
  pendingPrefixOf,
  publicKeyFor,
  ruleFor,
} from '../../storage/upload-rules';

const bytes = (...b: number[]) => Uint8Array.from(b);
const text = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

describe('uploads config (Phase 32)', () => {
  it('defaults to legacy with bounded lifetimes', () => {
    const c = readUploadsConfig({});
    expect(c.mode).toBe('legacy');
    expect(c.presignTtlSeconds).toBe(600);
    expect(c.viewTtlSeconds).toBe(900);
    expect(c.legacyMaxRequestBytes).toBe(100 * 1024 * 1024);
    expect(c.legacyMaxVideosPerRequest).toBe(2);
  });

  it('accepts presigned and refuses lifetimes above the caps', () => {
    const c = readUploadsConfig({
      UPLOAD_MODE: ' Presigned ',
      UPLOAD_PRESIGN_TTL_SECONDS: '3600',
      UPLOAD_VIEW_TTL_SECONDS: '120',
    });
    expect(c.mode).toBe('presigned');
    expect(c.presignTtlSeconds).toBe(600);
    expect(c.viewTtlSeconds).toBe(120);
    expect(readUploadsConfig({ UPLOAD_MODE: 'yes' }).mode).toBe('legacy');
  });
});

describe('field rules', () => {
  it('has the form limits per field', () => {
    expect(ruleFor('prot', 'fotoKegiatan')?.maxBytes).toBe(10 * 1024 * 1024);
    expect(ruleFor('prot', 'videoKegiatan')?.maxBytes).toBe(50 * 1024 * 1024);
    expect(ruleFor('prot', 'dokumenKurikulum')?.contentTypes).toEqual([
      'application/pdf',
    ]);
    expect(ruleFor('prot', 'image')).toBeNull();
    expect(ruleFor('nft', 'fotoKegiatan')).toBeNull();
    expect(ruleFor('nft', 'image')?.publicFolder).toBe('images/nfts');
  });

  it('builds keys from the content type, not the file name', () => {
    expect(pendingKey('prot', 'p1', 'u1', 'image/jpeg')).toBe(
      'pending/prot/p1/u1.jpg',
    );
    expect(pendingKey('prot', 'p1', 'u1', 'video/quicktime')).toBe(
      'pending/prot/p1/u1.mov',
    );
    expect(pendingPrefixOf('prot', 'p1')).toBe('pending/prot/p1/');
    expect(publicKeyFor('pending/prot/p1/u1.jpg', 'prot/foto-kegiatan')).toBe(
      'prot/foto-kegiatan/u1.jpg',
    );
  });
});

describe('file signatures', () => {
  it('recognises each allowed type', () => {
    expect(matchesSignature('image/jpeg', bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(
      true,
    );
    expect(
      matchesSignature(
        'image/png',
        bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
      ),
    ).toBe(true);
    expect(matchesSignature('image/webp', text('RIFF\0\0\0\0WEBPVP8 '))).toBe(
      true,
    );
    expect(matchesSignature('application/pdf', text('%PDF-1.7'))).toBe(true);
    expect(matchesSignature('video/mp4', text('\0\0\0\x18ftypmp42'))).toBe(
      true,
    );
    expect(
      matchesSignature('video/quicktime', text('\0\0\0\x14ftypqt  ')),
    ).toBe(true);
  });

  it('refuses mismatches, short input and unknown types', () => {
    expect(matchesSignature('image/png', bytes(0xff, 0xd8, 0xff))).toBe(false);
    expect(matchesSignature('application/pdf', text('<html>'))).toBe(false);
    expect(matchesSignature('image/webp', text('RIFF\0\0\0\0WAVE'))).toBe(
      false,
    );
    expect(matchesSignature('video/mp4', text('MZ\x90\0'))).toBe(false);
    expect(matchesSignature('image/jpeg', bytes())).toBe(false);
    expect(matchesSignature('text/html', text('<html>'))).toBe(false);
  });
});
