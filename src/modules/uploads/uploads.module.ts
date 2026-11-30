import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaUpload } from '../storage/entities/media-upload.entity';
import { PROT } from '../prot/entities/prot.entity';
import { StorageModule } from '../storage/storage.module';
import { PROTModule } from '../prot/prot.module';
import { AuditModule } from '../audit/audit.module';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';
import { UploadCleanupScheduler } from './upload-cleanup.scheduler';

/** Direct-to-storage uploads (Phase 32). */
@Module({
  imports: [
    TypeOrmModule.forFeature([MediaUpload, PROT]),
    StorageModule,
    PROTModule,
    AuditModule,
  ],
  controllers: [UploadsController],
  providers: [UploadsService, UploadCleanupScheduler],
  exports: [UploadsService],
})
export class UploadsModule {}
