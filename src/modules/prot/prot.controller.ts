import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFiles,
  ParseIntPipe,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  LegacyUploadGuard,
  legacyMulterOptions,
  type LegacyKind,
} from '../storage/legacy-upload';

/** Phase 32: disk spooling, per-field types and sizes, at most 100 MB / 2 videos per request. */
const legacyFiles = (kind: LegacyKind) =>
  [
    LegacyUploadGuard(kind),
    FilesInterceptor('files', 10, legacyMulterOptions(kind)),
  ] as const;
import { PROTService } from './prot.service';
import { CreatePROTDto } from './dto/create-prot.dto';
import { UpdatePROTDto } from './dto/update-prot.dto';
import { QueryPROTDto } from './dto/query-prot.dto';
import { SubmitKurasiDto } from './dto/submit-kurasi.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User, UserRole } from '../users/entities/user.entity';
import { AuditInterceptor } from '../audit/audit.interceptor';
import { ProtMediaService, type MediaViewer } from './prot-media.service';
import type { PROT } from './entities/prot.entity';

@Controller('prot')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PROTController {
  constructor(
    private readonly protService: PROTService,
    private readonly media: ProtMediaService,
  ) {}

  /** Phase 32: every PROT response goes through this (private keys → presigned GET for owners/reviewers only). */
  private view<T extends PROT>(prot: T, viewer: MediaViewer): Promise<T> {
    return this.media.forViewer(prot, viewer);
  }

  @Post()
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI, UserRole.PAKAR)
  @UseInterceptors(AuditInterceptor)
  async create(
    @Body() createPROTDto: CreatePROTDto,
    @CurrentUser() user: User,
  ) {
    return this.view(await this.protService.create(createPROTDto, user), user);
  }

  @Get()
  @Public()
  async findAll(@Query() query: QueryPROTDto, @CurrentUser() user?: User) {
    const result = await this.protService.findAll(query, user);
    return {
      ...result,
      data: await this.media.manyForViewer(result.data, user),
    };
  }

  @Get(':id')
  @Public()
  async findOne(@Param('id') id: string, @CurrentUser() user?: User) {
    return this.view(await this.protService.findOneForRead(id, user), user);
  }

  @Patch(':id')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async update(
    @Param('id') id: string,
    @Body() updatePROTDto: UpdatePROTDto,
    @CurrentUser() user: User,
  ) {
    return this.view(
      await this.protService.update(id, updatePROTDto, user.id, user.role),
      user,
    );
  }

  @Put(':id')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async updateFull(
    @Param('id') id: string,
    @Body() updatePROTDto: UpdatePROTDto,
    @CurrentUser() user: User,
  ) {
    return this.view(
      await this.protService.update(id, updatePROTDto, user.id, user.role),
      user,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN_KPOTI)
  async remove(@Param('id') id: string) {
    await this.protService.remove(id);
    return { message: 'PROT deleted successfully' };
  }

  @Post(':id/foto-kegiatan')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(...legacyFiles('fotoKegiatan'), AuditInterceptor)
  async addFotoKegiatan(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: User,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }
    return this.view(
      await this.protService.addFotoKegiatan(id, files, user),
      user,
    );
  }

  @Post(':id/video-kegiatan')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(...legacyFiles('videoKegiatan'), AuditInterceptor)
  async addVideoKegiatan(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: User,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }
    return this.view(
      await this.protService.addVideoKegiatan(id, files, user),
      user,
    );
  }

  @Delete(':id/foto-kegiatan/:index')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async removeFotoKegiatan(
    @Param('id') id: string,
    @Param('index', ParseIntPipe) index: number,
    @CurrentUser() user: User,
  ) {
    return this.view(
      await this.protService.removeFotoKegiatan(id, index, user),
      user,
    );
  }

  @Delete(':id/video-kegiatan/:index')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async removeVideoKegiatan(
    @Param('id') id: string,
    @Param('index', ParseIntPipe) index: number,
    @CurrentUser() user: User,
  ) {
    return this.view(
      await this.protService.removeVideoKegiatan(id, index, user),
      user,
    );
  }

  @Post(':id/dokumen-kurikulum')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(...legacyFiles('dokumenKurikulum'), AuditInterceptor)
  async addDokumenKurikulum(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: User,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }
    return this.view(
      await this.protService.addDokumenKurikulum(id, files, user),
      user,
    );
  }

  @Delete(':id/dokumen-kurikulum/:index')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async removeDokumenKurikulum(
    @Param('id') id: string,
    @Param('index', ParseIntPipe) index: number,
    @CurrentUser() user: User,
  ) {
    return this.view(
      await this.protService.removeDokumenKurikulum(id, index, user),
      user,
    );
  }

  @Post(':id/peralatan/:peralatanIndex/foto-alat')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(...legacyFiles('fotoAlat'), AuditInterceptor)
  async addFotoAlat(
    @Param('id') id: string,
    @Param('peralatanIndex', ParseIntPipe) peralatanIndex: number,
    @UploadedFiles() files: Express.Multer.File[],
    @CurrentUser() user: User,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }
    return this.view(
      await this.protService.addFotoAlat(id, peralatanIndex, files, user),
      user,
    );
  }

  @Delete(':id/peralatan/:peralatanIndex/foto-alat/:fotoIndex')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async removeFotoAlat(
    @Param('id') id: string,
    @Param('peralatanIndex', ParseIntPipe) peralatanIndex: number,
    @Param('fotoIndex', ParseIntPipe) fotoIndex: number,
    @CurrentUser() user: User,
  ) {
    return this.view(
      await this.protService.removeFotoAlat(
        id,
        peralatanIndex,
        fotoIndex,
        user,
      ),
      user,
    );
  }

  @Post(':id/submit-kurasi')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async submitKurasi(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Body() submitDto: SubmitKurasiDto,
  ) {
    return this.view(
      await this.protService.submitKurasi(id, user.id, submitDto.catatan),
      user,
    );
  }

  @Post(':id/resubmit')
  @Roles(UserRole.KURATOR_DAERAH, UserRole.ADMIN_KPOTI)
  @UseInterceptors(AuditInterceptor)
  async resubmitAfterRevisi(
    @Param('id') id: string,
    @CurrentUser() user: User,
    // Phase 26: optional note, like submit-kurasi (the route had no body before; an empty body still works).
    @Body() submitDto: SubmitKurasiDto,
  ) {
    return this.view(
      await this.protService.resubmitAfterRevisi(
        id,
        user.id,
        submitDto?.catatan,
      ),
      user,
    );
  }
}
