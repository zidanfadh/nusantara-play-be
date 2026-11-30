import {
  deletableProtObjectKey,
  isPendingKeyOf,
  mapProtMedia,
  normalizeIncomingBody,
  protMediaValues,
} from '../prot-media';
import { ProtMediaService } from '../prot-media.service';
import { UserRole } from '../../users/entities/user.entity';
import type { StorageService } from '../../storage/storage.service';

const ID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const PUBLIC_URL =
  'https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/prot/foto-kegiatan/a.jpg';
const OWN_KEY = `pending/prot/${ID}/b.jpg`;
const FOREIGN_KEY = `pending/prot/${OTHER}/c.jpg`;
const signed = (key: string) =>
  `http://127.0.0.1:9000/b/${key}?X-Amz-Signature=s`;

function record() {
  return {
    id: ID,
    fotoKegiatan: [PUBLIC_URL, OWN_KEY, FOREIGN_KEY],
    videoKegiatan: [`pending/prot/${ID}/v.mp4`],
    dokumenKurikulum: null as unknown as string[],
    peralatan: [
      {
        nama: 'Alat',
        fotoAlat: [OWN_KEY],
        urlPembelian: ['https://shop.example/x'],
      },
    ],
  };
}

const storage = {
  presignGet: jest.fn((key: string) => Promise.resolve(signed(key))),
  publicUrl: jest.fn((key: string) => `https://pub.example/${key}`),
  keyOf: jest.fn((url: string) => {
    const m = /^http:\/\/127\.0\.0\.1:9000\/b\/([^?]+)/.exec(url);
    return m ? m[1] : null;
  }),
} as unknown as StorageService;
const keyOf = (u: string) => storage.keyOf(u);

describe('prot media helpers (Phase 32)', () => {
  it('lists every stored value with its field', () => {
    expect(protMediaValues(record()).map((m) => m.field)).toEqual([
      'fotoKegiatan',
      'fotoKegiatan',
      'fotoKegiatan',
      'videoKegiatan',
      'fotoAlat',
    ]);
  });

  it('maps without mutating and leaves purchase links alone', async () => {
    const r = record();
    const mapped = await mapProtMedia(r, (v) =>
      v === PUBLIC_URL ? null : v.toUpperCase(),
    );
    expect(r.fotoKegiatan).toHaveLength(3);
    expect(mapped.fotoKegiatan).toEqual([
      OWN_KEY.toUpperCase(),
      FOREIGN_KEY.toUpperCase(),
    ]);
    expect(mapped.dokumenKurikulum).toBeNull();
    expect(mapped.peralatan[0].urlPembelian).toEqual([
      'https://shop.example/x',
    ]);
  });

  it('knows which keys belong to the record', () => {
    expect(isPendingKeyOf(ID, OWN_KEY)).toBe(true);
    expect(isPendingKeyOf(ID, FOREIGN_KEY)).toBe(false);
    expect(isPendingKeyOf(ID, PUBLIC_URL)).toBe(false);
  });

  it('turns view URLs back into own keys and drops foreign ones on PATCH', () => {
    const body = normalizeIncomingBody(
      {
        nama: 'x',
        fotoKegiatan: [PUBLIC_URL, FOREIGN_KEY, signed(OWN_KEY)],
        peralatan: [{ nama: 'A', fotoAlat: [signed(FOREIGN_KEY), OWN_KEY] }],
      },
      new Set([OWN_KEY]),
      keyOf,
    );
    expect(body.fotoKegiatan).toEqual([PUBLIC_URL, OWN_KEY]);
    expect(
      (body.peralatan as Array<{ fotoAlat: string[] }>)[0].fotoAlat,
    ).toEqual([OWN_KEY]);
    expect(body.nama).toBe('x');
  });

  it('accepts no private key at all for a new record', () => {
    const body = normalizeIncomingBody(
      { fotoKegiatan: [OWN_KEY, signed(OWN_KEY), PUBLIC_URL] },
      new Set<string>(),
      keyOf,
    );
    expect(body.fotoKegiatan).toEqual([PUBLIC_URL]);
  });
});

describe('ProtMediaService.forViewer', () => {
  const service = new ProtMediaService(storage);

  it("gives owners and reviewers presigned GETs for the record's own keys only", async () => {
    for (const role of [
      UserRole.KURATOR_DAERAH,
      UserRole.PAKAR,
      UserRole.ADMIN_KPOTI,
    ]) {
      const out = await service.forViewer(record(), { role });
      expect(out.fotoKegiatan).toEqual([PUBLIC_URL, signed(OWN_KEY)]);
      expect(out.peralatan[0].fotoAlat).toEqual([signed(OWN_KEY)]);
    }
  });

  it('never gives private URLs to anonymous or publik viewers', async () => {
    for (const viewer of [undefined, null, { role: UserRole.PUBLIK }]) {
      const out = await service.forViewer(record(), viewer);
      expect(out.fotoKegiatan).toEqual([PUBLIC_URL]);
      expect(out.videoKegiatan).toEqual([]);
      expect(out.peralatan[0].fotoAlat).toEqual([]);
      expect(JSON.stringify(out)).not.toContain('pending/');
    }
  });

  it('turns a public-prefix key into its public URL', async () => {
    const out = await service.forViewer(
      { ...record(), fotoKegiatan: ['prot/foto-kegiatan/z.jpg'] },
      undefined,
    );
    expect(out.fotoKegiatan).toEqual([
      'https://pub.example/prot/foto-kegiatan/z.jpg',
    ]);
  });
});

describe('deletableProtObjectKey (Phase 33)', () => {
  const OWN_BUCKET =
    'https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/';
  // Our bucket only, like StorageService.keyOf (no `.amazonaws.com/` fallback).
  const keyOf = (url: string) =>
    url.startsWith(OWN_BUCKET) ? url.slice(OWN_BUCKET.length) : null;

  it("allows the record's own private keys and published PROT files of our bucket", () => {
    expect(deletableProtObjectKey(ID, OWN_KEY, keyOf)).toBe(OWN_KEY);
    expect(deletableProtObjectKey(ID, PUBLIC_URL, keyOf)).toBe(
      'prot/foto-kegiatan/a.jpg',
    );
  });

  it("refuses another record's private key, other prefixes, other hosts and other buckets", () => {
    expect(deletableProtObjectKey(ID, FOREIGN_KEY, keyOf)).toBeNull();
    expect(
      deletableProtObjectKey(
        ID,
        `${OWN_BUCKET}pending/prot/${OTHER}/c.jpg`,
        keyOf,
      ),
    ).toBeNull();
    expect(deletableProtObjectKey(ID, 'images/nfts/x.png', keyOf)).toBeNull();
    expect(
      deletableProtObjectKey(ID, `${OWN_BUCKET}images/avatars/x.png`, keyOf),
    ).toBeNull();
    expect(
      deletableProtObjectKey(
        ID,
        'https://other-bucket.s3.ap-southeast-2.amazonaws.com/prot/foto-kegiatan/a.jpg',
        keyOf,
      ),
    ).toBeNull();
    expect(
      deletableProtObjectKey(
        ID,
        'https://evil.example/prot/foto-kegiatan/a.jpg',
        keyOf,
      ),
    ).toBeNull();
    expect(
      deletableProtObjectKey(ID, 'prot/../images/x.png', keyOf),
    ).toBeNull();
    expect(deletableProtObjectKey(ID, '', keyOf)).toBeNull();
    expect(deletableProtObjectKey(ID, null, keyOf)).toBeNull();
  });
});
