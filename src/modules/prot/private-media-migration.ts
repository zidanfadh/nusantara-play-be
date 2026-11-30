/**
 * RUNBOOK D.2 step 4 (Phase 33, Part A.3): make the existing files of NOT published PROT private.
 *
 * Files uploaded before the presigned switch are public at once (`prot/<folder>/<uuid>.<ext>`, legacy routes). For every
 * PROT whose status is not ARSIP_NASIONAL this moves the files it OWNS to its private prefix
 * (`pending/prot/<id>/<same file name>`), stores the key instead of the URL and records a `media_uploads` row
 * (`confirmed`, `is_public` false), so the Phase 32 code treats them like private uploads: owners and reviewers see them
 * through presigned URLs, publishing makes them public again, the Phase 25 REVISI route moves them back.
 *
 * Safety:
 * - Refuses to run before migration 1795500000000 (PROT media as real jsonb) is applied and verified (0 string values).
 * - Never touches ARSIP_NASIONAL records (selected out, and re-checked under a row lock before the switch).
 * - Moves only values it can match to an own upload: a URL of OUR bucket, key exactly `<the field's public
 *   folder>/<uuid>.<ext>`, the object exists, no other PROT references it, no `media_uploads` row tracks it. Everything
 *   else (external links, other buckets, other folders, NFT images, keys of the Phase 32 path) is skipped and listed.
 * - Dry run by default (a listing of every planned move and skip); `apply` must be asked for.
 * - Order per record: copy (database untouched) → one transaction (row lock, status re-check, values → keys, rows) →
 *   delete the public copies. A failed transaction deletes the new copies; a failed delete is retried by the next run
 *   (`sweepPublicCopies`). Running it again finds nothing new to move (idempotent).
 * - Logs keys and record ids only (no personal data).
 */
import { DataSource } from 'typeorm';
import { NormalizeProtMediaJsonb1795500000000 as JsonbMigration } from '../../migrations/1795500000000-NormalizeProtMediaJsonb';
import { MediaUpload } from '../storage/entities/media-upload.entity';
import { StorageService } from '../storage/storage.service';
import {
  PROT_FIELD_RULES,
  pendingPrefixOf,
  type ProtMediaField,
} from '../storage/upload-rules';
import { PROT, PROTStatus } from './entities/prot.entity';
import { mapProtMedia, protMediaValues } from './prot-media';
import { ProtMediaVisibilityService } from './prot-media-visibility.service';

export const REQUIRED_MIGRATION = 'NormalizeProtMediaJsonb1795500000000';

/** `<folder>/<uuid>.<ext>` exactly as `StorageService.uploadFile()` names legacy uploads. */
const UUID_FILE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{2,5}$/i;

export interface PlannedMove {
  protId: string;
  field: ProtMediaField;
  peralatanIndex: number | null;
  value: string;
  fromKey: string;
  toKey: string;
  contentType: string;
  size: number;
}

export interface Skip {
  protId: string;
  field: ProtMediaField;
  value: string;
  reason: string;
}

export interface RecordPlan {
  protId: string;
  status: PROTStatus;
  ownerId: string;
  moves: PlannedMove[];
  skips: Skip[];
}

export interface RunReport {
  apply: boolean;
  recordsChecked: number;
  moved: number;
  skipped: number;
  failedRecords: string[];
  leftoverPublicCopies: number;
}

export type Log = (line: string) => void;

export class PrivateMediaMigration {
  private readonly visibility: ProtMediaVisibilityService;

  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly log: Log = (line) => console.log(line),
  ) {
    this.visibility = new ProtMediaVisibilityService(
      storage,
      dataSource.getRepository(MediaUpload),
    );
  }

  /** Throws unless the jsonb migration is recorded and verified (0 string-typed media values). */
  async assertPreconditions(): Promise<void> {
    const applied = await this.dataSource.query<unknown[]>(
      'SELECT 1 FROM migrations WHERE name = $1',
      [REQUIRED_MIGRATION],
    );
    if (applied.length === 0) {
      throw new PreconditionError(
        `migration ${REQUIRED_MIGRATION} is not applied (Pending deployment item 6b); run the deploy first`,
      );
    }
    const [{ n }] = await this.dataSource.query<{ n: number }[]>(
      JsonbMigration.STRING_VALUES_SQL,
    );
    if (n !== 0) {
      throw new PreconditionError(
        `${n} PROT rows still hold string-typed media values (RUNBOOK B.4 query); resolve them first`,
      );
    }
  }

  /** The plan for one record (no side effects). */
  async planRecord(prot: PROT): Promise<RecordPlan> {
    const plan: RecordPlan = {
      protId: prot.id,
      status: prot.status,
      ownerId: prot.created_by,
      moves: [],
      skips: [],
    };
    const seen = new Set<string>();
    for (const { field, value, peralatanIndex } of mediaWithIndex(prot)) {
      if (seen.has(value)) continue;
      seen.add(value);
      const skip = (reason: string) =>
        plan.skips.push({ protId: prot.id, field, value, reason });
      if (value.startsWith(pendingPrefixOf('prot', prot.id))) continue; // already private
      if (value.startsWith('pending/')) {
        skip('a private key of another record');
        continue;
      }
      const key = this.storage.keyOf(value);
      if (!key) {
        skip('not a URL of our bucket');
        continue;
      }
      const folder = PROT_FIELD_RULES[field].publicFolder;
      const file = key.slice(folder.length + 1);
      if (!key.startsWith(`${folder}/`) || !UUID_FILE.test(file)) {
        skip(`not an upload of this field (expected ${folder}/<uuid>.<ext>)`);
        continue;
      }
      if (await this.referencedElsewhere(prot.id, key)) {
        skip('referenced by another PROT');
        continue;
      }
      if (
        await this.dataSource.getRepository(MediaUpload).existsBy({
          object_key: key,
        })
      ) {
        skip('tracked by media_uploads (Phase 32 path)');
        continue;
      }
      const head = await this.storage.head(key);
      if (!head) {
        skip('object does not exist');
        continue;
      }
      plan.moves.push({
        protId: prot.id,
        field,
        peralatanIndex,
        value,
        fromKey: key,
        toKey: `${pendingPrefixOf('prot', prot.id)}${file}`,
        contentType: head.contentType || 'application/octet-stream',
        size: head.size,
      });
    }
    return plan;
  }

  /** Dry run (default) or apply, over every PROT that is not ARSIP_NASIONAL. */
  async run(opts: { apply: boolean }): Promise<RunReport> {
    await this.assertPreconditions();
    const repo = this.dataSource.getRepository(PROT);
    const ids = (
      await this.dataSource.query<{ id: string }[]>(
        `SELECT id FROM prot WHERE status <> $1 ORDER BY created_at, id`,
        [PROTStatus.ARSIP_NASIONAL],
      )
    ).map((r) => r.id);
    const report: RunReport = {
      apply: opts.apply,
      recordsChecked: ids.length,
      moved: 0,
      skipped: 0,
      failedRecords: [],
      leftoverPublicCopies: 0,
    };
    this.log(
      `[media:make-private] ${opts.apply ? 'APPLY' : 'DRY RUN (nothing changes; add --apply to move)'}: ${ids.length} PROT not published`,
    );
    for (const id of ids) {
      const prot = await repo.findOneBy({ id });
      if (!prot || prot.status === PROTStatus.ARSIP_NASIONAL) continue;
      const plan = await this.planRecord(prot);
      for (const s of plan.skips) {
        report.skipped += 1;
        this.log(`SKIP  prot ${s.protId} ${s.field} ${s.value} (${s.reason})`);
      }
      for (const m of plan.moves) {
        this.log(
          `${opts.apply ? 'MOVE ' : 'WOULD'} prot ${m.protId} ${m.field} ${m.fromKey} -> ${m.toKey}`,
        );
      }
      if (!opts.apply) {
        report.moved += plan.moves.length;
        continue;
      }
      if (plan.moves.length > 0) {
        try {
          report.moved += await this.applyRecord(plan);
        } catch (error) {
          report.failedRecords.push(id);
          this.log(
            `FAIL  prot ${id}: ${(error as Error)?.message ?? 'unknown error'} (nothing changed for this record)`,
          );
        }
      }
      // A public copy that a failed delete left behind (this run or an earlier one) is removed now.
      report.leftoverPublicCopies +=
        await this.visibility.sweepPublicCopies(id);
    }
    this.log(
      `[media:make-private] ${report.recordsChecked} records, ${report.moved} ${opts.apply ? 'moved' : 'would move'}, ${report.skipped} skipped, ${report.failedRecords.length} failed, ${report.leftoverPublicCopies} public copies not deleted`,
    );
    return report;
  }

  /** copy → transaction → delete. Returns the number of moved values. */
  private async applyRecord(plan: RecordPlan): Promise<number> {
    const copied: string[] = [];
    const undoCopies = async () => {
      for (const key of copied) {
        await this.storage.deleteKey(key).catch(() => undefined);
      }
    };
    try {
      for (const m of plan.moves) {
        await this.storage.copy(m.fromKey, m.toKey);
        copied.push(m.toKey);
      }
      await this.dataSource.transaction(async (manager) => {
        const repo = manager.getRepository(PROT);
        const locked = await repo.findOne({
          where: { id: plan.protId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!locked || locked.status === PROTStatus.ARSIP_NASIONAL) {
          throw new Error('published or removed meanwhile');
        }
        const current = new Set(protMediaValues(locked).map((v) => v.value));
        const byValue = new Map(
          plan.moves
            .filter((m) => current.has(m.value))
            .map((m) => [m.value, m.toKey]),
        );
        if (byValue.size !== plan.moves.length) {
          throw new Error('media changed meanwhile');
        }
        const mapped = await mapProtMedia(locked, (v) => byValue.get(v) ?? v);
        locked.fotoKegiatan = mapped.fotoKegiatan;
        locked.videoKegiatan = mapped.videoKegiatan;
        locked.dokumenKurikulum = mapped.dokumenKurikulum;
        locked.peralatan = mapped.peralatan;
        await repo.save(locked);
        const now = new Date();
        await manager.getRepository(MediaUpload).insert(
          plan.moves.map((m) => ({
            user_id: plan.ownerId,
            record_type: 'prot' as const,
            record_id: plan.protId,
            field: m.field,
            peralatan_index: m.peralatanIndex,
            object_key: m.toKey,
            content_type: m.contentType,
            max_bytes: PROT_FIELD_RULES[m.field].maxBytes,
            size_bytes: String(m.size),
            status: 'confirmed' as const,
            is_public: false,
            expires_at: now,
            confirmed_at: now,
          })),
        );
      });
    } catch (error) {
      await undoCopies();
      throw error;
    }
    for (const m of plan.moves) {
      await this.storage.deleteKey(m.fromKey).catch(() => {
        this.log(
          `WARN  prot ${plan.protId}: public copy ${m.fromKey} not deleted; the next run removes it`,
        );
      });
    }
    return plan.moves.length;
  }

  private async referencedElsewhere(
    protId: string,
    key: string,
  ): Promise<boolean> {
    const rows = await this.dataSource.query<unknown[]>(
      `SELECT 1 FROM prot WHERE id <> $1 AND strpos(
         COALESCE("fotoKegiatan"::text, '') || COALESCE("videoKegiatan"::text, '') ||
         COALESCE(dokumen_kurikulum::text, '') || COALESCE(peralatan::text, ''), $2) > 0 LIMIT 1`,
      [protId, key],
    );
    return rows.length > 0;
  }
}

export class PreconditionError extends Error {}

/** Media values with the equipment index of `fotoAlat` values. */
function mediaWithIndex(prot: PROT): Array<{
  field: ProtMediaField;
  value: string;
  peralatanIndex: number | null;
}> {
  const out: Array<{
    field: ProtMediaField;
    value: string;
    peralatanIndex: number | null;
  }> = [];
  for (const { field, value } of protMediaValues({
    ...prot,
    peralatan: [],
  })) {
    out.push({ field, value, peralatanIndex: null });
  }
  (Array.isArray(prot.peralatan) ? prot.peralatan : []).forEach((item, i) => {
    for (const v of Array.isArray(item?.fotoAlat) ? item.fotoAlat : []) {
      if (typeof v === 'string') {
        out.push({ field: 'fotoAlat', value: v, peralatanIndex: i });
      }
    }
  });
  return out;
}
