import {
  mkdtempSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { legacyMaxFiles, legacyRule, sweepSpool } from '../legacy-upload';

const MB = 1024 * 1024;

describe('legacy multipart limits (Phase 32)', () => {
  it('keeps every request at or below 100 MB and 2 videos', () => {
    const total = 100 * MB;
    expect(legacyMaxFiles('fotoKegiatan', total)).toBe(10);
    expect(legacyMaxFiles('fotoAlat', total)).toBe(10);
    expect(legacyMaxFiles('videoKegiatan', total)).toBe(2);
    expect(legacyMaxFiles('dokumenKurikulum', total)).toBe(5);
    expect(legacyMaxFiles('video', total)).toBe(2);
    for (const kind of [
      'fotoKegiatan',
      'fotoAlat',
      'videoKegiatan',
      'dokumenKurikulum',
    ] as const) {
      expect(
        legacyMaxFiles(kind, total) * legacyRule(kind).maxBytes,
      ).toBeLessThanOrEqual(total);
    }
  });

  it('follows a lower configured total', () => {
    expect(legacyMaxFiles('videoKegiatan', 60 * MB)).toBe(1);
    expect(legacyMaxFiles('fotoKegiatan', 30 * MB)).toBe(3);
    expect(legacyMaxFiles('dokumenKurikulum', 5 * MB)).toBe(1);
  });

  it('uses the presigned per-field rules for the generic routes', () => {
    expect(legacyRule('avatar').maxBytes).toBe(10 * MB);
    expect(legacyRule('document').contentTypes).toEqual(['application/pdf']);
    expect(legacyRule('nftImage').contentTypes).toContain('image/webp');
  });
});

describe('spool sweep', () => {
  it('removes only old .part files', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'np-sweep-'));
    process.env.UPLOAD_SPOOL_DIR = dir;
    try {
      writeFileSync(join(dir, 'old.part'), 'x');
      writeFileSync(join(dir, 'new.part'), 'x');
      writeFileSync(join(dir, 'keep.txt'), 'x');
      const twoHoursAgo = (Date.now() - 2 * 3600_000) / 1000;
      utimesSync(join(dir, 'old.part'), twoHoursAgo, twoHoursAgo);
      expect(await sweepSpool()).toBe(1);
      expect(readdirSync(dir).sort()).toEqual(['keep.txt', 'new.part']);
    } finally {
      delete process.env.UPLOAD_SPOOL_DIR;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
