import {
  BadRequestException,
  ForbiddenException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThan, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { StorageService } from '../storage/storage.service';
import { MediaUpload } from '../storage/entities/media-upload.entity';
import {
  pendingKey,
  publicKeyFor,
  ruleFor,
  type ProtMediaField,
  type UploadField,
} from '../storage/upload-rules';
import { matchesSignature, SIGNATURE_BYTES } from '../storage/file-signature';
import {
  readUploadsConfig,
  type UploadsConfig,
} from '../../config/uploads.config';
import { PROT } from '../prot/entities/prot.entity';
import { assertCanEditProtMedia, type ActingUser } from '../prot/prot.service';
import { UserRole } from '../users/entities/user.entity';
import type { PresignUploadDto } from './dto/presign-upload.dto';
import { UploadError } from './upload-error';

export interface PresignResult {
  uploadId: string;
  method: 'POST';
  url: string;
  fields: Record<string, string>;
  key: string;
  maxBytes: number;
  expiresAt: string;
}

export type ConfirmResult =
  | { recordType: 'prot'; uploadId: string; prot: PROT }
  | { recordType: 'nft'; uploadId: string; url: string };

/**
 * Direct-to-storage uploads (Phase 32). The API never holds file bytes: it issues a presigned POST for one exact key,
 * then confirms what arrived (HEAD + the first bytes) and attaches the key to the record.
 */
@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  readonly config: UploadsConfig;

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(MediaUpload)
    private readonly uploads: Repository<MediaUpload>,
    @InjectRepository(PROT)
    private readonly prots: Repository<PROT>,
    private readonly storage: StorageService,
    configService?: ConfigService,
  ) {
    this.config =
      configService?.get<UploadsConfig>('uploads') ?? readUploadsConfig();
  }

  private assertEnabled(): void {
    if (this.config.mode !== 'presigned') {
      throw new UploadError(
        HttpStatus.NOT_FOUND,
        'uploads_disabled',
        'Direct uploads are not enabled (UPLOAD_MODE=legacy)',
      );
    }
  }

  /** Validates the request and the record, then issues one presigned POST. */
  async presign(
    user: ActingUser,
    dto: PresignUploadDto,
    now: Date = new Date(),
  ): Promise<PresignResult> {
    this.assertEnabled();
    const field = dto.field as UploadField;
    const rule = ruleFor(dto.recordType, field);
    if (!rule) {
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'invalid_field',
        `Field ${dto.field} does not belong to ${dto.recordType}`,
      );
    }
    const contentType = dto.contentType.trim().toLowerCase();
    if (!rule.contentTypes.includes(contentType)) {
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'type_not_allowed',
        `Content type ${contentType} is not allowed for ${dto.field}`,
      );
    }
    if (dto.size < 1) {
      throw new UploadError(HttpStatus.BAD_REQUEST, 'empty_file', 'Empty file');
    }
    if (dto.size > rule.maxBytes) {
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'too_large',
        `File exceeds ${rule.maxBytes} bytes for ${dto.field}`,
      );
    }

    let recordId: string | null = null;
    let peralatanIndex: number | null = null;
    if (dto.recordType === 'prot') {
      const prot = await this.prots.findOne({ where: { id: dto.recordId } });
      if (!prot) throw new NotFoundException('PROT tidak ditemukan');
      assertCanEditProtMedia(prot, user);
      if (field === 'fotoAlat') {
        peralatanIndex = this.assertPeralatanIndex(prot, dto.peralatanIndex);
      }
      recordId = prot.id;
    } else if (user.role !== UserRole.ADMIN_KPOTI) {
      throw new ForbiddenException(
        'Hanya admin yang dapat mengunggah gambar NFT',
      );
    }

    const uploadId = randomUUID();
    const key = pendingKey(
      dto.recordType,
      recordId ?? uploadId,
      randomUUID(),
      contentType,
    );
    const expiresAt = new Date(
      now.getTime() + this.config.presignTtlSeconds * 1000,
    );
    const since = new Date(
      now.getTime() - this.config.pendingMaxAgeHours * 3600 * 1000,
    );

    // Pending cap, exact under concurrency: one advisory lock per user for the count + insert.
    await this.dataSource.transaction(async (manager) => {
      await manager.query(
        `SELECT pg_advisory_xact_lock(hashtext('media_uploads:' || $1))`,
        [user.id],
      );
      const open = await manager
        .getRepository(MediaUpload)
        .createQueryBuilder('u')
        .where('u.user_id = :uid', { uid: user.id })
        .andWhere(`u.status = 'issued'`)
        .andWhere('u.created_at >= :since', { since })
        .getCount();
      if (open >= this.config.maxPendingPerUser) {
        throw new UploadError(
          HttpStatus.TOO_MANY_REQUESTS,
          'too_many_pending',
          'Too many unfinished uploads; finish or wait before starting more',
        );
      }
      await manager.getRepository(MediaUpload).insert({
        id: uploadId,
        user_id: user.id,
        record_type: dto.recordType,
        record_id: recordId,
        field,
        peralatan_index: peralatanIndex,
        object_key: key,
        content_type: contentType,
        max_bytes: rule.maxBytes,
        status: 'issued',
        is_public: false,
        expires_at: expiresAt,
      });
    });

    const post = await this.storage.presignPost(
      key,
      contentType,
      rule.maxBytes,
      this.config.presignTtlSeconds,
    );
    return {
      uploadId,
      method: 'POST',
      url: post.url,
      fields: post.fields,
      key,
      maxBytes: rule.maxBytes,
      expiresAt: expiresAt.toISOString(),
    };
  }

  private assertPeralatanIndex(
    prot: Pick<PROT, 'peralatan'>,
    index: number | undefined | null,
  ): number {
    const items = Array.isArray(prot.peralatan) ? prot.peralatan : [];
    if (
      index === undefined ||
      index === null ||
      index < 0 ||
      index >= items.length
    ) {
      throw new BadRequestException(`Invalid peralatan index: ${index}`);
    }
    return index;
  }

  /** Marks an upload rejected and deletes what arrived (best effort; the cleanup catches leftovers). */
  private async reject(row: MediaUpload): Promise<void> {
    await this.uploads.update(
      { id: row.id, status: 'issued' },
      { status: 'rejected' },
    );
    try {
      await this.storage.deleteKey(row.object_key);
    } catch (error) {
      this.logger.warn(
        `Rejected upload ${row.id}: delete failed (${(error as Error)?.name ?? 'UnknownError'})`,
      );
    }
  }

  /**
   * Checks what arrived and attaches it. Only the user who started the upload can confirm it (anyone else: 404); a
   * second confirm is refused (409, replay); an unconfirmed upload older than 24 h is gone (410).
   */
  async confirm(
    user: ActingUser,
    uploadId: string,
    now: Date = new Date(),
  ): Promise<ConfirmResult> {
    this.assertEnabled();
    const row = await this.uploads.findOne({ where: { id: uploadId } });
    if (!row || row.user_id !== user.id) {
      throw new UploadError(
        HttpStatus.NOT_FOUND,
        'not_found',
        'Upload not found',
      );
    }
    if (row.status === 'confirmed') {
      throw new UploadError(
        HttpStatus.CONFLICT,
        'already_confirmed',
        'Upload already confirmed',
      );
    }
    if (row.status === 'rejected') {
      throw new UploadError(
        HttpStatus.CONFLICT,
        'rejected',
        'Upload was rejected',
      );
    }
    if (
      now.getTime() - row.created_at.getTime() >
      this.config.pendingMaxAgeHours * 3600 * 1000
    ) {
      throw new UploadError(HttpStatus.GONE, 'expired', 'Upload expired');
    }

    const head = await this.storage.head(row.object_key);
    if (!head) {
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'upload_missing',
        'The file has not arrived in storage',
      );
    }
    if (head.size < 1 || head.size > row.max_bytes) {
      await this.reject(row);
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'too_large',
        'File size outside the allowed range',
      );
    }
    if (head.contentType !== row.content_type) {
      await this.reject(row);
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'type_mismatch',
        'Stored content type does not match',
      );
    }
    const start = await this.storage.readStart(row.object_key, SIGNATURE_BYTES);
    if (!matchesSignature(row.content_type, start)) {
      await this.reject(row);
      throw new UploadError(
        HttpStatus.BAD_REQUEST,
        'signature_mismatch',
        'File contents do not match the declared type',
      );
    }

    if (row.record_type === 'nft') return this.confirmNft(row, head.size, now);
    return this.confirmProt(row, user, head.size, now);
  }

  private async confirmProt(
    row: MediaUpload,
    user: ActingUser,
    size: number,
    now: Date,
  ): Promise<ConfirmResult> {
    const prot = await this.dataSource.transaction(async (manager) => {
      const record = await manager.getRepository(PROT).findOne({
        where: { id: row.record_id! },
        lock: { mode: 'pessimistic_write' },
      });
      if (!record) throw new NotFoundException('PROT tidak ditemukan');
      // The record may have been submitted or handed to someone else since the presign.
      assertCanEditProtMedia(record, user);
      const claimed = await manager
        .getRepository(MediaUpload)
        .update(
          { id: row.id, status: 'issued' },
          { status: 'confirmed', confirmed_at: now, size_bytes: String(size) },
        );
      if (!claimed.affected) {
        throw new UploadError(
          HttpStatus.CONFLICT,
          'already_confirmed',
          'Upload already confirmed',
        );
      }
      const field = row.field as ProtMediaField;
      if (field === 'fotoAlat') {
        const index = this.assertPeralatanIndex(record, row.peralatan_index);
        const item = record.peralatan[index];
        item.fotoAlat = [...(item.fotoAlat ?? []), row.object_key];
        record.peralatan = [...record.peralatan];
      } else {
        record[field] = [...(record[field] ?? []), row.object_key];
      }
      return manager.getRepository(PROT).save(record);
    });
    return { recordType: 'prot', uploadId: row.id, prot };
  }

  /** NFT images are public catalog images: after the checks the file moves to `images/nfts/` at once. */
  private async confirmNft(
    row: MediaUpload,
    size: number,
    now: Date,
  ): Promise<ConfirmResult> {
    const rule = ruleFor('nft', 'image')!;
    const publicKey = publicKeyFor(row.object_key, rule.publicFolder);
    const claimed = await this.uploads.update(
      { id: row.id, status: 'issued' },
      { status: 'confirmed', confirmed_at: now, size_bytes: String(size) },
    );
    if (!claimed.affected) {
      throw new UploadError(
        HttpStatus.CONFLICT,
        'already_confirmed',
        'Upload already confirmed',
      );
    }
    await this.storage.copy(row.object_key, publicKey);
    await this.uploads.update(
      { id: row.id },
      { object_key: publicKey, is_public: true },
    );
    await this.storage.deleteKey(row.object_key);
    return {
      recordType: 'nft',
      uploadId: row.id,
      url: this.storage.publicUrl(publicKey),
    };
  }

  /**
   * Daily cleanup: unconfirmed uploads older than 24 h (row + object) and rejected rows. Returns the number of rows
   * removed. A failing object delete keeps the row for the next run.
   */
  async cleanupStale(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(
      now.getTime() - this.config.pendingMaxAgeHours * 3600 * 1000,
    );
    const stale = await this.uploads.find({
      where: [
        { status: 'issued', created_at: LessThan(cutoff) },
        { status: 'rejected', created_at: LessThan(cutoff) },
      ],
      take: 1000,
    });
    let removed = 0;
    for (const row of stale) {
      try {
        await this.storage.deleteKey(row.object_key);
        await this.uploads.delete({ id: row.id, status: row.status });
        removed += 1;
      } catch (error) {
        this.logger.warn(
          `Upload cleanup: delete failed for one object (${(error as Error)?.name ?? 'UnknownError'})`,
        );
      }
    }
    return removed;
  }
}
