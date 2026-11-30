import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PROTService } from './prot.service';
import { PROTController } from './prot.controller';
import { VerifikasiController } from './verifikasi.controller';
import { VerifikasiService } from './verifikasi.service';
import { AdminProtController } from './admin-prot.controller';
import { ProtAdminService } from './prot-admin.service';
import { ProtMediaService } from './prot-media.service';
import { ProtMediaVisibilityService } from './prot-media-visibility.service';
import { MediaUpload } from '../storage/entities/media-upload.entity';
import { PROT } from './entities/prot.entity';
import { Verifikasi } from './entities/verifikasi.entity';
import { VerifikasiQueue } from './entities/verifikasi-queue.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { StorageModule } from '../storage/storage.module';
import { DaerahModule } from '../daerah/daerah.module';
import { AuditModule } from '../audit/audit.module';
import { UsersModule } from '../users/users.module';
import { BlockchainModule } from '../blockchain/blockchain.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PROT,
      Verifikasi,
      VerifikasiQueue,
      AuditLog,
      MediaUpload,
    ]),
    StorageModule,
    DaerahModule,
    AuditModule,
    UsersModule,
    BlockchainModule,
  ],
  controllers: [PROTController, VerifikasiController, AdminProtController],
  providers: [
    PROTService,
    VerifikasiService,
    ProtAdminService,
    ProtMediaService,
    ProtMediaVisibilityService,
  ],
  exports: [PROTService, VerifikasiService, ProtMediaService],
})
export class PROTModule {}
