import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../storage/storage.service';
import { isObjectKey } from '../storage/s3-location';
import {
  readUploadsConfig,
  type UploadsConfig,
} from '../../config/uploads.config';
import { UserRole } from '../users/entities/user.entity';
import type { PROT } from './entities/prot.entity';
import { isPendingKeyOf, mapProtMedia } from './prot-media';

/** Who looks at a record; `undefined` / `null` = anonymous. */
export type MediaViewer = { role?: UserRole | string } | null | undefined;

type ProtMediaShape = Pick<
  PROT,
  'id' | 'fotoKegiatan' | 'videoKegiatan' | 'dokumenKurikulum' | 'peralatan'
>;

/**
 * Turns stored media values into what a viewer may receive (Phase 32). Callers have ALREADY checked that the viewer
 * may read the record (`canReadProtDetail`, the role filter of `findAll`, the review queue rules).
 *
 * - full URLs: unchanged (legacy uploads and published media);
 * - the record's own private keys (`pending/prot/<id>/…`): a presigned GET (≤ 15 min) for logged-in non-publik
 *   viewers (owners, reviewers, admins); dropped for anonymous and publik viewers (a published record never holds
 *   any, this is the safety net);
 * - any other key: its public URL when under a public prefix, else dropped.
 */
@Injectable()
export class ProtMediaService {
  readonly config: UploadsConfig;

  constructor(
    private readonly storage: StorageService,
    configService?: ConfigService,
  ) {
    this.config =
      configService?.get<UploadsConfig>('uploads') ?? readUploadsConfig();
  }

  static mayViewPrivate(viewer: MediaViewer): boolean {
    return (
      !!viewer &&
      !!viewer.role &&
      String(viewer.role) !== String(UserRole.PUBLIK)
    );
  }

  async forViewer<T extends ProtMediaShape>(
    prot: T,
    viewer: MediaViewer,
  ): Promise<T> {
    const privateOk = ProtMediaService.mayViewPrivate(viewer);
    return mapProtMedia(prot, async (value) => {
      if (!isObjectKey(value)) return value;
      if (isPendingKeyOf(prot.id, value)) {
        return privateOk
          ? this.storage.presignGet(value, this.config.viewTtlSeconds)
          : null;
      }
      if (value.startsWith('prot/') || value.startsWith('images/')) {
        return this.storage.publicUrl(value);
      }
      return null;
    });
  }

  async manyForViewer<T extends ProtMediaShape>(
    list: T[],
    viewer: MediaViewer,
  ): Promise<T[]> {
    return Promise.all(list.map((p) => this.forViewer(p, viewer)));
  }
}
