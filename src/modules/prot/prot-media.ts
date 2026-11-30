/**
 * The media values of a PROT record (Phase 32). Pure; unit-tested in `__tests__/prot-media.spec.ts`.
 *
 * A stored value is either a full URL (legacy uploads, published media, external links: used as is) or an object
 * KEY of a private upload (`pending/prot/<protId>/<uuid>.<ext>`). Keys never leave the API as they are: owners and
 * reviewers get a short-lived presigned GET URL, everybody else nothing.
 */
import type { PROT, Peralatan } from './entities/prot.entity';
import { isObjectKey } from '../storage/s3-location';
import { pendingPrefixOf, type ProtMediaField } from '../storage/upload-rules';

export type MediaMapper = (
  value: string,
  field: ProtMediaField,
) => string | null | Promise<string | null>;

const LIST_FIELDS = [
  'fotoKegiatan',
  'videoKegiatan',
  'dokumenKurikulum',
] as const;

/** Every stored media value with its field (fotoAlat of every equipment item included; urlPembelian excluded). */
export function protMediaValues(
  prot: Pick<PROT, ProtMediaListField | 'peralatan'>,
): Array<{ field: ProtMediaField; value: string }> {
  const out: Array<{ field: ProtMediaField; value: string }> = [];
  for (const field of LIST_FIELDS) {
    for (const v of asList(prot[field])) out.push({ field, value: v });
  }
  for (const item of asItems(prot.peralatan)) {
    for (const v of asList(item?.fotoAlat))
      out.push({ field: 'fotoAlat', value: v });
  }
  return out;
}

type ProtMediaListField = (typeof LIST_FIELDS)[number];

function asList(value: unknown): string[] {
  return Array.isArray(value)
    ? (value as unknown[]).filter((v): v is string => typeof v === 'string')
    : [];
}

function asItems(value: unknown): Peralatan[] {
  return Array.isArray(value) ? (value as Peralatan[]) : [];
}

/**
 * A copy of the record with every media value mapped (`null` = dropped). Other fields and the equipment's
 * `urlPembelian` are untouched; the input is not mutated.
 */
export async function mapProtMedia<
  T extends Pick<PROT, ProtMediaListField | 'peralatan'>,
>(prot: T, mapper: MediaMapper): Promise<T> {
  const mapList = async (list: unknown, field: ProtMediaField) => {
    if (!Array.isArray(list)) return list as string[];
    const mapped = await Promise.all(
      (list as unknown[]).map((v) =>
        typeof v === 'string'
          ? Promise.resolve(mapper(v, field))
          : Promise.resolve(null),
      ),
    );
    return mapped.filter((v): v is string => typeof v === 'string');
  };
  const copy = { ...prot };
  for (const field of LIST_FIELDS) {
    (copy as Record<string, unknown>)[field] = await mapList(
      prot[field],
      field,
    );
  }
  if (Array.isArray(prot.peralatan)) {
    copy.peralatan = await Promise.all(
      prot.peralatan.map(async (item) =>
        item && Array.isArray(item.fotoAlat)
          ? { ...item, fotoAlat: await mapList(item.fotoAlat, 'fotoAlat') }
          : item,
      ),
    );
  }
  return copy;
}

/** True when a stored value is a private key of THIS record (the only keys ever presigned for it). */
export function isPendingKeyOf(protId: string, value: string): boolean {
  return (
    isObjectKey(value) && value.startsWith(pendingPrefixOf('prot', protId))
  );
}

/**
 * Incoming media values of a create / PATCH (the edit form sends `peralatan[].fotoAlat` back as displayed): a presigned URL of one of
 * the record's own keys becomes that key again; a key or own-bucket URL the record does not already hold is dropped
 * (a client can never attach another record's private file). Other values (legacy public URLs) pass unchanged.
 */
export function normalizeIncomingMedia(
  incoming: unknown,
  existingKeys: ReadonlySet<string>,
  keyOfUrl: (url: string) => string | null,
): string[] | undefined {
  if (!Array.isArray(incoming)) return undefined;
  const out: string[] = [];
  for (const v of incoming as unknown[]) {
    if (typeof v !== 'string') continue;
    if (isObjectKey(v)) {
      if (existingKeys.has(v)) out.push(v);
      continue;
    }
    const key = keyOfUrl(v);
    if (key && key.startsWith('pending/')) {
      if (existingKeys.has(key)) out.push(key);
      continue;
    }
    out.push(v);
  }
  return out;
}

/**
 * Applies `normalizeIncomingMedia` to every media list of a create / update body (mutates a COPY). `existingKeys` =
 * the keys the record already holds (empty for a new record).
 */
export function normalizeIncomingBody<T extends Record<string, unknown>>(
  body: T,
  existingKeys: ReadonlySet<string>,
  keyOfUrl: (url: string) => string | null,
): T {
  const copy: Record<string, unknown> = { ...body };
  for (const field of LIST_FIELDS) {
    if (field in copy) {
      const n = normalizeIncomingMedia(copy[field], existingKeys, keyOfUrl);
      if (n) copy[field] = n;
    }
  }
  if (Array.isArray(copy.peralatan)) {
    copy.peralatan = (copy.peralatan as Array<Record<string, unknown>>).map(
      (item) => {
        if (!item || typeof item !== 'object' || !('fotoAlat' in item))
          return item;
        const n = normalizeIncomingMedia(item.fotoAlat, existingKeys, keyOfUrl);
        return n ? { ...item, fotoAlat: n } : item;
      },
    );
  }
  return copy as T;
}

/**
 * Phase 33: the object key that removing `value` from PROT `protId` may delete, or null (the stored value is still removed,
 * the object is kept). Only keys of OUR bucket under a prefix PROT media owns: the record's own private prefix
 * (`pending/prot/<protId>/`) or the published PROT layout (`prot/`). A URL of another host or bucket, another record's
 * private key, NFT / avatar images and anything else give null. `keyOfUrl` must recognise only our own bucket (no
 * `.amazonaws.com/` fallback). The caller still checks that no OTHER record references a `prot/` key.
 */
export function deletableProtObjectKey(
  protId: string,
  value: unknown,
  keyOfUrl: (url: string) => string | null,
): string | null {
  if (typeof value !== 'string' || value === '') return null;
  const key = isObjectKey(value) ? value : keyOfUrl(value);
  if (!key || !isObjectKey(key)) return null;
  if (key.startsWith('pending/')) {
    return key.startsWith(pendingPrefixOf('prot', protId)) ? key : null;
  }
  return key.startsWith('prot/') ? key : null;
}
