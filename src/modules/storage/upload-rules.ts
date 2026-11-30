/**
 * What each upload field accepts (Phase 32). Pure; the frontend's `lib/prot/upload-rules.ts` has the same numbers
 * (photos 10 MB, videos 50 MB, PDF 20 MB). Used by the presigned flow (presign conditions and confirm checks) and by
 * the legacy multipart limits.
 */
export type ProtMediaField =
  | 'fotoKegiatan'
  | 'videoKegiatan'
  | 'dokumenKurikulum'
  | 'fotoAlat';
export type UploadRecordType = 'prot' | 'nft';
export type UploadField = ProtMediaField | 'image';

export interface FieldRule {
  contentTypes: readonly string[];
  maxBytes: number;
  /** Folder of the PUBLISHED object (the existing public prefix layout, unchanged). */
  publicFolder: string;
}

const MB = 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const PROT_FIELD_RULES: Readonly<Record<ProtMediaField, FieldRule>> = {
  fotoKegiatan: {
    contentTypes: IMAGE_TYPES,
    maxBytes: 10 * MB,
    publicFolder: 'prot/foto-kegiatan',
  },
  fotoAlat: {
    contentTypes: IMAGE_TYPES,
    maxBytes: 10 * MB,
    publicFolder: 'prot/peralatan',
  },
  videoKegiatan: {
    contentTypes: ['video/mp4', 'video/quicktime'],
    maxBytes: 50 * MB,
    publicFolder: 'prot/video-kegiatan',
  },
  dokumenKurikulum: {
    contentTypes: ['application/pdf'],
    maxBytes: 20 * MB,
    publicFolder: 'prot/dokumen-kurikulum',
  },
};

export const NFT_IMAGE_RULE: FieldRule = {
  contentTypes: IMAGE_TYPES,
  maxBytes: 10 * MB,
  publicFolder: 'images/nfts',
};

export const PROT_MEDIA_FIELDS = Object.keys(
  PROT_FIELD_RULES,
) as ProtMediaField[];

export function ruleFor(
  recordType: UploadRecordType,
  field: UploadField,
): FieldRule | null {
  if (recordType === 'nft') return field === 'image' ? NFT_IMAGE_RULE : null;
  return field in PROT_FIELD_RULES
    ? PROT_FIELD_RULES[field as ProtMediaField]
    : null;
}

/** The file extension comes from the (checked) content type, never from the client's file name. */
export const EXTENSION_FOR_TYPE: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

/** Private (unpublished) uploads: `pending/<recordType>/<recordId>/<uuid>.<ext>`. */
export const PENDING_PREFIX = 'pending/';

export function pendingKey(
  recordType: UploadRecordType,
  recordId: string,
  uuid: string,
  contentType: string,
): string {
  return `${PENDING_PREFIX}${recordType}/${recordId}/${uuid}.${EXTENSION_FOR_TYPE[contentType]}`;
}

/** The prefix every private object of one record shares. */
export function pendingPrefixOf(
  recordType: UploadRecordType,
  recordId: string,
): string {
  return `${PENDING_PREFIX}${recordType}/${recordId}/`;
}

/** `pending/prot/<id>/<file>` → `prot/<folder>/<file>` (same file name, so the uuid stays unique). */
export function publicKeyFor(pendingObjectKey: string, folder: string): string {
  const file = pendingObjectKey.slice(pendingObjectKey.lastIndexOf('/') + 1);
  return `${folder}/${file}`;
}
