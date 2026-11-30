import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

export const UPLOAD_RECORD_TYPES = ['prot', 'nft'] as const;
export const UPLOAD_FIELDS = [
  'fotoKegiatan',
  'videoKegiatan',
  'dokumenKurikulum',
  'fotoAlat',
  'image',
] as const;

/** `POST /api/uploads/presign` (Phase 32). */
export class PresignUploadDto {
  @IsIn(UPLOAD_RECORD_TYPES)
  recordType: (typeof UPLOAD_RECORD_TYPES)[number];

  /** The PROT id (required for recordType "prot"). */
  @ValidateIf((o: PresignUploadDto) => o.recordType === 'prot')
  @IsUUID()
  recordId?: string;

  @IsIn(UPLOAD_FIELDS)
  field: (typeof UPLOAD_FIELDS)[number];

  /** Only for field "fotoAlat". */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1000)
  peralatanIndex?: number;

  @IsString()
  @MaxLength(100)
  contentType: string;

  /** Declared size in bytes; checked against the field's limit here and enforced by the storage policy. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  size: number;
}
