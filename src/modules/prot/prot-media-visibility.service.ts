import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { StorageService } from '../storage/storage.service';
import { MediaUpload } from '../storage/entities/media-upload.entity';
import {
  PROT_FIELD_RULES,
  pendingPrefixOf,
  publicKeyFor,
  type ProtMediaField,
} from '../storage/upload-rules';
import type { PROT } from './entities/prot.entity';
import { isPendingKeyOf, mapProtMedia, protMediaValues } from './prot-media';

export type MediaTarget = 'public' | 'private';

export interface MediaMove {
  field: ProtMediaField;
  /** The stored value before / after (a key while private, the public URL while published). */
  oldValue: string;
  newValue: string;
  fromKey: string;
  toKey: string;
}

export interface MovePlan {
  protId: string;
  target: MediaTarget;
  moves: MediaMove[];
  /** Target keys already copied (deleted again by `abort`). */
  copied: string[];
}

/**
 * Moves a record's Phase 32 media between the private prefix and the public prefix when it is published
 * (DIVERIFIKASI → ARSIP_NASIONAL) or taken back (ARSIP_NASIONAL → REVISI, Phase 25 admin route).
 *
 * Order, so a failure at any point leaves a consistent record and a retry is safe:
 * 1. `prepare`: server-side COPY of every object to its new key (the database is untouched; a failing copy deletes the
 *    copies made so far and throws 503, the record keeps its status and its working media);
 * 2. `apply` inside the caller's transaction (row lock, status change): the stored values and `media_uploads` rows
 *    switch to the new keys;
 * 3. after the commit `finish` deletes the old objects (a failed delete leaves an orphan copy that nothing references:
 *    logged, never visible: a private copy is private, a stale public copy is the old published file);
 *    if the transaction fails, `abort` deletes the new copies instead.
 *
 * Legacy media (public URLs from the multipart routes, no `media_uploads` row) are never moved: they stay public, and
 * the frontend's hidden-media denylist still applies to them.
 */
@Injectable()
export class ProtMediaVisibilityService {
  private readonly logger = new Logger(ProtMediaVisibilityService.name);

  constructor(
    private readonly storage: StorageService,
    @InjectRepository(MediaUpload)
    private readonly uploads: Repository<MediaUpload>,
  ) {}

  /** Which values move, and where to (no side effects). */
  async plan(prot: PROT, target: MediaTarget): Promise<MovePlan> {
    const values = protMediaValues(prot);
    const moves: MediaMove[] = [];
    const seen = new Set<string>();
    if (target === 'public') {
      for (const { field, value } of values) {
        if (!isPendingKeyOf(prot.id, value) || seen.has(value)) continue;
        seen.add(value);
        const toKey = publicKeyFor(value, PROT_FIELD_RULES[field].publicFolder);
        moves.push({
          field,
          oldValue: value,
          newValue: this.storage.publicUrl(toKey),
          fromKey: value,
          toKey,
        });
      }
    } else {
      const candidates = values
        .map((v) => ({ ...v, key: this.storage.keyOf(v.value) }))
        .filter((v): v is typeof v & { key: string } =>
          Boolean(v.key?.startsWith('prot/')),
        );
      const keys = [...new Set(candidates.map((c) => c.key))];
      const rows = keys.length
        ? await this.uploads.find({
            where: {
              record_type: 'prot',
              record_id: prot.id,
              is_public: true,
              object_key: In(keys),
            },
          })
        : [];
      const ours = new Set(rows.map((r) => r.object_key));
      for (const c of candidates) {
        if (!ours.has(c.key) || seen.has(c.value)) continue;
        seen.add(c.value);
        const toKey = `${pendingPrefixOf('prot', prot.id)}${c.key.slice(c.key.lastIndexOf('/') + 1)}`;
        moves.push({
          field: c.field,
          oldValue: c.value,
          newValue: toKey,
          fromKey: c.key,
          toKey,
        });
      }
    }
    return { protId: prot.id, target, moves, copied: [] };
  }

  /** Step 1: copies (no database change). Throws 503 after undoing its own copies. */
  async prepare(prot: PROT, target: MediaTarget): Promise<MovePlan> {
    const plan = await this.plan(prot, target);
    for (const move of plan.moves) {
      try {
        await this.storage.copy(move.fromKey, move.toKey);
        plan.copied.push(move.toKey);
      } catch (error) {
        this.logger.warn(
          `Media ${target} move for PROT ${prot.id}: copy failed (${(error as Error)?.name ?? 'UnknownError'}); nothing changed`,
        );
        await this.abort(plan);
        throw new ServiceUnavailableException(
          'File media tidak dapat dipindahkan saat ini; status tidak berubah. Silakan coba lagi.',
        );
      }
    }
    return plan;
  }

  /** Step 2, inside the caller's transaction: the stored values and the rows point to the new keys. */
  async apply(
    manager: EntityManager,
    prot: PROT,
    plan: MovePlan,
  ): Promise<PROT> {
    if (plan.moves.length === 0) return prot;
    const byOld = new Map(plan.moves.map((m) => [m.oldValue, m.newValue]));
    const mapped = await mapProtMedia(prot, (v) => byOld.get(v) ?? v);
    Object.assign(prot, {
      fotoKegiatan: mapped.fotoKegiatan,
      videoKegiatan: mapped.videoKegiatan,
      dokumenKurikulum: mapped.dokumenKurikulum,
      peralatan: mapped.peralatan,
    });
    const rows = manager.getRepository(MediaUpload);
    for (const m of plan.moves) {
      await rows.update(
        { record_id: plan.protId, object_key: m.fromKey },
        { object_key: m.toKey, is_public: plan.target === 'public' },
      );
    }
    return prot;
  }

  /** Step 3 after the commit: the old objects go. Returns how many could not be deleted (logged). */
  async finish(plan: MovePlan): Promise<number> {
    let leftovers = 0;
    for (const m of plan.moves) {
      try {
        await this.storage.deleteKey(m.fromKey);
      } catch (error) {
        leftovers += 1;
        this.logger.warn(
          `Media ${plan.target} move for PROT ${plan.protId}: old copy not deleted (${(error as Error)?.name ?? 'UnknownError'})`,
        );
      }
    }
    return leftovers;
  }

  /**
   * Idempotent repair for an unpublished record: deletes the public copy of every confirmed private upload of the
   * record (the public key is deterministic: `<public folder>/<same file name>`; deleting a missing key succeeds).
   * Run again by a repeated `moveToRevisi`, so a delete that failed in `finish` can always be retried.
   */
  async sweepPublicCopies(protId: string): Promise<number> {
    const rows = await this.uploads.find({
      where: {
        record_type: 'prot',
        record_id: protId,
        is_public: false,
        status: 'confirmed',
      },
    });
    let failed = 0;
    for (const row of rows) {
      const rule = PROT_FIELD_RULES[row.field as ProtMediaField];
      if (!rule) continue;
      try {
        await this.storage.deleteKey(
          publicKeyFor(row.object_key, rule.publicFolder),
        );
      } catch {
        failed += 1;
      }
    }
    return failed;
  }

  /** The transaction failed: delete the new copies, the old ones are still referenced. */
  async abort(plan: MovePlan): Promise<void> {
    for (const key of plan.copied) {
      try {
        await this.storage.deleteKey(key);
      } catch (error) {
        this.logger.warn(
          `Media ${plan.target} move for PROT ${plan.protId}: new copy not removed after a failure (${(error as Error)?.name ?? 'UnknownError'})`,
        );
      }
    }
    plan.copied = [];
  }
}
