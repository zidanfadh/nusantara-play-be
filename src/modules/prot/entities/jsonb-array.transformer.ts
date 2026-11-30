import type { ValueTransformer } from 'typeorm';

/**
 * PROT media columns (jsonb). Phase 33: the PostgreSQL driver already JSON-encodes jsonb values, so `to()` hands the
 * array (or object) over unchanged. The old transformer stringified it first, which stored a JSON STRING inside the
 * jsonb column (Phase 32 observation; migration 1795500000000 converts those rows).
 *
 * `to(null)` gives `[]`: an empty list means the same to every reader, and production's `dokumen_kurikulum` is
 * NOT NULL (a JS null would become SQL NULL). `from()` accepts both shapes (a real array / object, or a string that
 * holds one), so older rows keep working before and after the migration.
 */
export const JsonbArrayTransformer: ValueTransformer = {
  to(value: unknown): unknown {
    if (value === undefined) return undefined;
    if (value === null) return [];
    return value;
  },
  from(value: unknown): unknown {
    if (value === null || value === undefined) return null;
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      // A plain string that is not JSON: keep it (readers ignore non-arrays), never fail the whole record.
      return value;
    }
  },
};
