import {
  Body,
  Controller,
  HttpCode,
  Post,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { AuditInterceptor } from '../audit/audit.interceptor';
import { ProtMediaService } from '../prot/prot-media.service';
import { PresignUploadDto } from './dto/presign-upload.dto';
import { ConfirmUploadDto } from './dto/confirm-upload.dto';
import { UploadsService } from './uploads.service';
import { UploadErrorFilter } from './upload-error';

/** Per user: 60 presigns and 60 confirms per minute (one form save may start ~30) (UserThrottlerGuard tracks the user id). */
export const PRESIGN_THROTTLE = { limit: 60, ttl: 60_000 };
export const CONFIRM_THROTTLE = { limit: 60, ttl: 60_000 };

/**
 * Direct-to-storage uploads (Phase 32), only while `UPLOAD_MODE=presigned` (otherwise 404 `uploads_disabled`).
 * Browser path `/backend-api/uploads/*`. The file itself goes from the browser straight to the storage URL.
 */
@Controller('uploads')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseFilters(UploadErrorFilter)
export class UploadsController {
  constructor(
    private readonly uploads: UploadsService,
    private readonly media: ProtMediaService,
  ) {}

  @Post('presign')
  @HttpCode(200)
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @Throttle({ default: PRESIGN_THROTTLE })
  presign(@CurrentUser() user: User, @Body() dto: PresignUploadDto) {
    return this.uploads.presign(user, dto);
  }

  @Post('confirm')
  @HttpCode(200)
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @Throttle({ default: CONFIRM_THROTTLE })
  @UseInterceptors(AuditInterceptor)
  async confirm(@CurrentUser() user: User, @Body() dto: ConfirmUploadDto) {
    const result = await this.uploads.confirm(user, dto.uploadId);
    if (result.recordType === 'prot') {
      return { ...result, prot: await this.media.forViewer(result.prot, user) };
    }
    return result;
  }
}
