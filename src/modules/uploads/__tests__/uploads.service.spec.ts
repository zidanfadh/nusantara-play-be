import { ConfigService } from '@nestjs/config';
import type { DataSource, Repository } from 'typeorm';
import { readUploadsConfig } from '../../../config/uploads.config';
import type { StorageService } from '../../storage/storage.service';
import type { MediaUpload } from '../../storage/entities/media-upload.entity';
import type { PROT } from '../../prot/entities/prot.entity';
import { UserRole } from '../../users/entities/user.entity';
import { UploadsService } from '../uploads.service';
import { UploadError } from '../upload-error';
import { UploadCleanupScheduler } from '../upload-cleanup.scheduler';

function service(
  mode: 'legacy' | 'presigned',
  uploads: Partial<Repository<MediaUpload>> = {},
) {
  const config = new ConfigService({
    uploads: readUploadsConfig({ UPLOAD_MODE: mode }),
  });
  return new UploadsService(
    {} as DataSource,
    uploads as Repository<MediaUpload>,
    {} as Repository<PROT>,
    { deleteKey: jest.fn() } as unknown as StorageService,
    config,
  );
}

const user = { id: 'u1', role: UserRole.KURATOR_DAERAH };

describe('UploadsService (Phase 32)', () => {
  it('answers 404 uploads_disabled in legacy mode, before touching anything', async () => {
    const s = service('legacy');
    for (const call of [
      () =>
        s.presign(user, {
          recordType: 'prot',
          recordId: 'x',
          field: 'fotoKegiatan',
          contentType: 'image/png',
          size: 1,
        }),
      () => s.confirm(user, 'x'),
    ]) {
      await expect(call()).rejects.toMatchObject({
        code: 'uploads_disabled',
        status: 404,
      });
    }
  });

  it('refuses an unknown field and a type outside the allow-list without a database call', async () => {
    const s = service('presigned');
    await expect(
      s.presign(user, {
        recordType: 'nft',
        field: 'fotoKegiatan',
        contentType: 'image/png',
        size: 1,
      }),
    ).rejects.toBeInstanceOf(UploadError);
    await expect(
      s.presign(user, {
        recordType: 'prot',
        recordId: 'x',
        field: 'videoKegiatan',
        contentType: 'image/png',
        size: 1,
      }),
    ).rejects.toMatchObject({ code: 'type_not_allowed' });
  });

  it('the scheduler logs a failed cleanup and returns null instead of throwing', async () => {
    const failing = {
      cleanupStale: jest.fn().mockRejectedValue(new Error('boom')),
    } as unknown as UploadsService;
    await expect(new UploadCleanupScheduler(failing).run()).resolves.toBeNull();
    const ok = {
      cleanupStale: jest.fn().mockResolvedValue(3),
    } as unknown as UploadsService;
    await expect(new UploadCleanupScheduler(ok).run()).resolves.toBe(3);
  });
});
