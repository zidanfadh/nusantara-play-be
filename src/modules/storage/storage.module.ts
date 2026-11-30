import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';

// Phase 33: the generic /api/upload/* routes (image, avatar, document, video, DELETE file) were removed; nothing in
// the product called them. Uploads go through the PROT / NFT routes and /api/uploads (Phase 32).
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
