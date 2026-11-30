/**
 * StorageService against the local MinIO (Phase 32): the endpoint / path-style option, the public URL format, and the
 * bucket layout (anonymous GET only under the public prefix).
 */
import { ConfigService } from '@nestjs/config';
import awsConfig from '../../src/config/aws.config';
import { StorageService } from '../../src/modules/storage/storage.service';
import {
  anonymousStatus,
  assertMinioRunning,
  MINIO_BUCKET,
  MINIO_ENDPOINT,
} from '../minio';

function makeService(): StorageService {
  const config = new ConfigService({ aws: awsConfig() });
  return new StorageService(config);
}

function fakeFile(
  name: string,
  mimetype: string,
  body: string,
): Express.Multer.File {
  const buffer = Buffer.from(body);
  return {
    fieldname: 'files',
    originalname: name,
    encoding: '7bit',
    mimetype,
    size: buffer.length,
    buffer,
  } as Express.Multer.File;
}

describe('StorageService on local MinIO (Phase 32)', () => {
  beforeAll(assertMinioRunning);

  it('uploads with the endpoint option and returns the endpoint URL; public prefix readable anonymously', async () => {
    const storage = makeService();
    expect(storage.location.endpoint).toBe(MINIO_ENDPOINT);
    const url = await storage.uploadFile(
      fakeFile('a.png', 'image/png', 'png-bytes'),
      'prot/foto-kegiatan',
    );
    expect(
      url.startsWith(`${MINIO_ENDPOINT}/${MINIO_BUCKET}/prot/foto-kegiatan/`),
    ).toBe(true);
    expect(await anonymousStatus(url)).toBe(200);
    await storage.deleteFile(url);
    expect(await anonymousStatus(url)).toBe(404);
  });

  it('keeps everything outside the public prefixes private', async () => {
    const storage = makeService();
    const url = await storage.uploadFile(
      fakeFile('b.pdf', 'application/pdf', '%PDF-1.4'),
      'pending/test',
    );
    expect(await anonymousStatus(url)).toBe(403);
    await storage.deleteFile(url);
  });
});
