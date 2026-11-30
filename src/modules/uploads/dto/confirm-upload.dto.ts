import { IsUUID } from 'class-validator';

/** `POST /api/uploads/confirm` (Phase 32). */
export class ConfirmUploadDto {
  @IsUUID()
  uploadId: string;
}
