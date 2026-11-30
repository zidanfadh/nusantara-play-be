import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export type MediaUploadStatus = 'issued' | 'confirmed' | 'rejected';

/**
 * One direct-to-storage upload (Phase 32): issued by `POST /api/uploads/presign`, attached by
 * `POST /api/uploads/confirm`. `object_key` is where the file lives NOW: `pending/<recordType>/<recordId>/<uuid>.<ext>`
 * while private, `prot/<folder>/<uuid>.<ext>` after the record was published (and back after REVISI). Unconfirmed
 * rows (and their objects) older than 24 h are deleted by the daily cleanup. Names match migration 1795400000000.
 */
@Entity('media_uploads')
@Check(
  'CHK_media_uploads_status',
  `"status" IN ('issued', 'confirmed', 'rejected')`,
)
@Check('CHK_media_uploads_record_type', `"record_type" IN ('prot', 'nft')`)
@Index('IDX_media_uploads_user_id_status', ['user_id', 'status'])
@Index('IDX_media_uploads_status_created_at', ['status', 'created_at'])
@Index('IDX_media_uploads_record', ['record_type', 'record_id'])
export class MediaUpload {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_media_uploads',
  })
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_media_uploads_user_id',
  })
  user?: User;

  @Column({ type: 'text' })
  record_type: 'prot' | 'nft';

  /** The PROT id; null for NFT images (the NFT may not exist yet). */
  @Column({ type: 'uuid', nullable: true })
  record_id: string | null;

  /** fotoKegiatan | videoKegiatan | dokumenKurikulum | fotoAlat | image */
  @Column({ type: 'text' })
  field: string;

  @Column({ type: 'int', nullable: true })
  peralatan_index: number | null;

  @Index('UQ_media_uploads_object_key', { unique: true })
  @Column({ type: 'text' })
  object_key: string;

  @Column({ type: 'text' })
  content_type: string;

  @Column({ type: 'int' })
  max_bytes: number;

  @Column({ type: 'bigint', nullable: true })
  size_bytes: string | null;

  @Column({ type: 'text', default: 'issued' })
  status: MediaUploadStatus;

  /** True while the object is under the public prefix (published record). */
  @Column({ type: 'boolean', default: false })
  is_public: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  /** When the presigned POST stops working. */
  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  confirmed_at: Date | null;
}
