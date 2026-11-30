import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  PROT,
  PROTJenis,
  TargetUsia,
  PROTStatus,
} from './entities/prot.entity';
import { CreatePROTDto } from './dto/create-prot.dto';
import { UpdatePROTDto } from './dto/update-prot.dto';
import { QueryPROTDto } from './dto/query-prot.dto';
import { DaerahService } from '../daerah/daerah.service';
import { StorageService } from '../storage/storage.service';
import { VerifikasiQueue } from './entities/verifikasi-queue.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { AUDIT_SELF_REVIEW_OVERRIDE, checkSelfReview } from './self-review';
import {
  deletableProtObjectKey,
  normalizeIncomingBody,
  protMediaValues,
} from './prot-media';
import { ProtMediaVisibilityService } from './prot-media-visibility.service';
import { isObjectKey } from '../storage/s3-location';

/** The fields of the acting user that the edit rules need. */
export type ActingUser = Pick<User, 'id' | 'role'>;

const EDITABLE_STATUSES: readonly PROTStatus[] = [
  PROTStatus.DRAFT,
  PROTStatus.REVISI,
];

/**
 * The edit rules for a PROT and its media (B1; Phase 32 also uses them for presigned uploads): only the owner or
 * admin_kpoti (ForbiddenException), and only while the status is DRAFT or REVISI (BadRequestException).
 */
export function assertCanEditProtMedia(
  prot: Pick<PROT, 'created_by' | 'status'>,
  user: ActingUser,
): void {
  if (user.role !== UserRole.ADMIN_KPOTI && prot.created_by !== user.id) {
    throw new ForbiddenException(
      'Anda tidak memiliki akses untuk edit PROT ini',
    );
  }

  if (!EDITABLE_STATUSES.includes(prot.status)) {
    throw new BadRequestException(
      `PROT dengan status ${prot.status} tidak bisa diedit`,
    );
  }
}

@Injectable()
export class PROTService {
  private readonly logger = new Logger(PROTService.name);

  constructor(
    @InjectRepository(PROT)
    private protRepository: Repository<PROT>,
    @InjectRepository(VerifikasiQueue)
    private queueRepository: Repository<VerifikasiQueue>,
    private daerahService: DaerahService,
    private storageService: StorageService,
    @InjectRepository(AuditLog)
    private auditRepository: Repository<AuditLog>,
    private visibility: ProtMediaVisibilityService,
  ) {}

  async create(createPROTDto: CreatePROTDto, user: User): Promise<PROT> {
    // Validate daerah cascade
    await this.validateDaerahKode(createPROTDto);

    // Pakar: restrict to their own province
    if (user.role === UserRole.PAKAR) {
      if (!user.daerah_id) {
        throw new BadRequestException(
          'Anda belum memiliki data daerah. Silakan perbarui profil Anda terlebih dahulu.',
        );
      }

      const ancestors = await this.daerahService.findAncestors(user.daerah_id);
      const province = ancestors[0];

      if (
        !createPROTDto.provinsiKode ||
        createPROTDto.provinsiKode !== province.kode
      ) {
        throw new ForbiddenException(
          `Anda hanya dapat menambahkan PROT di provinsi ${province.nama}.`,
        );
      }
    }

    // Phase 32: a new record holds no private keys, so none may come in with the body.
    const body = normalizeIncomingBody(
      createPROTDto as unknown as Record<string, unknown>,
      new Set<string>(),
      (url) => this.storageService.keyOf(url),
    ) as unknown as CreatePROTDto;
    const prot = this.protRepository.create({
      ...body,
      created_by: user.id,
      status: PROTStatus.DRAFT, // Explicit default
    });
    return this.protRepository.save(prot);
  }

  private async enrichWithDaerahNames(prot: PROT): Promise<
    PROT & {
      provinsiName: string | null;
      kabkotaName: string | null;
      kecamatanName: string | null;
      desaName: string | null;
    }
  > {
    const resolveName = async (
      kode: string | null | undefined,
    ): Promise<string | null> => {
      if (!kode) return null;
      try {
        const daerah = await this.daerahService.findByKode(kode);
        return daerah.nama;
      } catch {
        return null;
      }
    };

    const [provinsiName, kabkotaName, kecamatanName, desaName] =
      await Promise.all([
        resolveName(prot.provinsiKode),
        resolveName(prot.kabkotaKode),
        resolveName(prot.kecamatanKode),
        resolveName(prot.desaKode),
      ]);

    return { ...prot, provinsiName, kabkotaName, kecamatanName, desaName };
  }

  async findAll(
    query: QueryPROTDto,
    user?: User,
  ): Promise<{
    data: (PROT & {
      provinsiName: string | null;
      kabkotaName: string | null;
      kecamatanName: string | null;
      desaName: string | null;
    })[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const queryBuilder = this.protRepository.createQueryBuilder('prot');

    // Status filter based on role. Never log the user's id or email (P2).
    if (!user || user.role === UserRole.PUBLIK) {
      // Public users only see published
      queryBuilder.andWhere('prot.status = :roleStatus', {
        roleStatus: PROTStatus.ARSIP_NASIONAL,
      });
    } else if (user.role === UserRole.KURATOR_DAERAH) {
      // Kurator see own PROT or published
      queryBuilder.andWhere(
        '(prot.created_by = :userId OR prot.status = :roleStatus)',
        { userId: user.id, roleStatus: PROTStatus.ARSIP_NASIONAL },
      );
    } else if (user.role === UserRole.PAKAR) {
      // Pakar see DIKURASI + DIVERIFIKASI + ARSIP_NASIONAL
      queryBuilder.andWhere('prot.status IN (:...roleStatuses)', {
        roleStatuses: [
          PROTStatus.DIKURASI,
          PROTStatus.DIVERIFIKASI,
          PROTStatus.ARSIP_NASIONAL,
        ],
      });
    }
    // ADMIN_KPOTI sees all statuses (no filter applied)
    this.logger.debug(`findAll: role filter ${user?.role ?? 'guest'}`);

    if (query.jenis) {
      queryBuilder.andWhere('prot.jenis = :jenis', { jenis: query.jenis });
    }

    if (query.provinsi) {
      queryBuilder.andWhere('prot.provinsiKode = :provinsi', {
        provinsi: query.provinsi,
      });
    }

    if (query.kabkota) {
      queryBuilder.andWhere('prot.kabkotaKode = :kabkota', {
        kabkota: query.kabkota,
      });
    }

    if (query.kecamatan) {
      queryBuilder.andWhere('prot.kecamatanKode = :kecamatan', {
        kecamatan: query.kecamatan,
      });
    }

    if (query.desa) {
      queryBuilder.andWhere('prot.desaKode = :desa', { desa: query.desa });
    }

    if (query.targetUsia) {
      queryBuilder.andWhere('prot.targetUsia = :targetUsia', {
        targetUsia: query.targetUsia,
      });
    }

    if (query.search) {
      queryBuilder.andWhere('prot.nama ILIKE :search', {
        search: `%${query.search}%`,
      });
    }

    if (query.status) {
      queryBuilder.andWhere('prot.status = :status', { status: query.status });
    }

    if (query.created_by) {
      queryBuilder.andWhere('prot.created_by = :created_by', {
        created_by: query.created_by,
      });
    }

    queryBuilder.skip(skip).take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    const totalPages = Math.ceil(total / limit);

    const enrichedData = await Promise.all(
      data.map((prot) => this.enrichWithDaerahNames(prot)),
    );

    return {
      data: enrichedData,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(id: string): Promise<
    PROT & {
      provinsiName: string | null;
      kabkotaName: string | null;
      kecamatanName: string | null;
      desaName: string | null;
    }
  > {
    const prot = await this.protRepository.findOne({ where: { id } });
    if (!prot) {
      throw new NotFoundException(`PROT with ID ${id} not found`);
    }
    return this.enrichWithDaerahNames(prot);
  }

  private canReadProtDetail(prot: PROT, user?: User): boolean {
    if (!user || user.role === UserRole.PUBLIK) {
      return prot.status === PROTStatus.ARSIP_NASIONAL;
    }

    if (user.role === UserRole.KURATOR_DAERAH) {
      return (
        prot.created_by === user.id || prot.status === PROTStatus.ARSIP_NASIONAL
      );
    }

    if (user.role === UserRole.PAKAR) {
      return [
        PROTStatus.DIKURASI,
        PROTStatus.DIVERIFIKASI,
        PROTStatus.ARSIP_NASIONAL,
      ].includes(prot.status);
    }

    return user.role === UserRole.ADMIN_KPOTI;
  }

  async findOneForRead(
    id: string,
    user?: User,
  ): Promise<
    PROT & {
      provinsiName: string | null;
      kabkotaName: string | null;
      kecamatanName: string | null;
      desaName: string | null;
    }
  > {
    const prot = await this.protRepository.findOne({ where: { id } });
    if (!prot) {
      throw new NotFoundException(`PROT with ID ${id} not found`);
    }

    if (!this.canReadProtDetail(prot, user)) {
      if (!user || user.role === UserRole.PUBLIK) {
        throw new NotFoundException(`PROT with ID ${id} not found`);
      }

      throw new ForbiddenException(
        'Anda tidak memiliki akses untuk melihat PROT ini',
      );
    }

    return this.enrichWithDaerahNames(prot);
  }

  async update(
    id: string,
    updatePROTDto: UpdatePROTDto,
    userId: string,
    userRole: UserRole,
  ): Promise<PROT> {
    const prot = await this.findOne(id);

    this.assertCanEditMedia(prot, { id: userId, role: userRole });

    // Validate daerah cascade if provided
    const dto = updatePROTDto as Partial<CreatePROTDto>;
    if (
      dto.provinsiKode !== undefined ||
      dto.kabkotaKode !== undefined ||
      dto.kecamatanKode !== undefined ||
      dto.desaKode !== undefined
    ) {
      await this.validateDaerahKode({
        ...prot,
        ...dto,
      } as CreatePROTDto);
    }

    // Phase 32: view URLs of the record's own private files become their keys again; foreign keys are dropped.
    const existingKeys = new Set(
      protMediaValues(prot)
        .map((m) => m.value)
        .filter(isObjectKey),
    );
    Object.assign(
      prot,
      normalizeIncomingBody(
        updatePROTDto as unknown as Record<string, unknown>,
        existingKeys,
        (url) => this.storageService.keyOf(url),
      ),
    );
    return this.protRepository.save(prot);
  }

  async remove(id: string): Promise<void> {
    const prot = await this.findOne(id);
    await this.protRepository.remove(prot);
  }

  /**
   * The edit rules for a PROT and its media (B1), the same rules update()
   * uses: only the owner or admin_kpoti (ForbiddenException), and only while
   * the status is DRAFT or REVISI (BadRequestException). Media routes call
   * this BEFORE any S3 upload or delete.
   */
  private assertCanEditMedia(prot: PROT, user: ActingUser): void {
    assertCanEditProtMedia(prot, user);
  }

  /**
   * Deletes an S3 object AFTER the database no longer points to it. A failed
   * delete only leaves an orphaned object, so it is logged (error name only:
   * no secrets, no personal data) and the request still succeeds.
   */
  /**
   * True when a PROT other than `protId` holds `key` in any media column (as a key or inside a URL). Text search on
   * the jsonb, so it works for real arrays and for the older string-encoded values alike (Phase 32 / 33).
   */
  private async isReferencedByOtherProt(
    protId: string,
    key: string,
  ): Promise<boolean> {
    const columns = [
      'fotoKegiatan',
      'videoKegiatan',
      'dokumenKurikulum',
      'peralatan',
    ].map(
      (p) =>
        `COALESCE("${this.protRepository.metadata.findColumnWithPropertyName(p)!.databaseName}"::text, '')`,
    );
    const rows: unknown[] = await this.protRepository.query(
      `SELECT 1 FROM "${this.protRepository.metadata.tableName}"
        WHERE id <> $1 AND strpos(${columns.join(' || ')}, $2) > 0 LIMIT 1`,
      [protId, key],
    );
    return rows.length > 0;
  }

  private async deleteStoredFileAfterSave(
    protId: string,
    field: string,
    fileUrl: string,
  ): Promise<void> {
    try {
      // Phase 33: only an object this record may own, and only while no other PROT (any status, any owner) still
      // references it; otherwise the value is gone from this record but the object stays.
      const key = deletableProtObjectKey(protId, fileUrl, (url) =>
        this.storageService.keyOf(url),
      );
      if (!key || (await this.isReferencedByOtherProt(protId, key))) {
        this.logger.warn(
          `Kept the object of a ${field} value removed from PROT ${protId}: not an own upload of this record.`,
        );
        return;
      }
      await this.storageService.deleteFile(key);
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'UnknownError';
      this.logger.warn(
        `S3 delete failed after removing ${field} from PROT ${protId} (${reason}); the object may be orphaned.`,
      );
    }
  }

  async addFotoKegiatan(
    id: string,
    files: Express.Multer.File[],
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    const urls = await Promise.all(
      files.map((file) =>
        this.storageService.uploadFile(file, 'prot/foto-kegiatan'),
      ),
    );

    prot.fotoKegiatan = prot.fotoKegiatan || [];
    prot.fotoKegiatan.push(...urls);

    return this.protRepository.save(prot);
  }

  async addVideoKegiatan(
    id: string,
    files: Express.Multer.File[],
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    const urls = await Promise.all(
      files.map((file) =>
        this.storageService.uploadFile(file, 'prot/video-kegiatan'),
      ),
    );

    prot.videoKegiatan = prot.videoKegiatan || [];
    prot.videoKegiatan.push(...urls);

    return this.protRepository.save(prot);
  }

  async removeFotoKegiatan(
    id: string,
    index: number,
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    if (!prot.fotoKegiatan || prot.fotoKegiatan.length === 0) {
      throw new BadRequestException('No foto kegiatan to remove');
    }

    if (index < 0 || index >= prot.fotoKegiatan.length) {
      throw new BadRequestException(`Invalid index: ${index}`);
    }

    const [removedUrl] = prot.fotoKegiatan.splice(index, 1);
    const saved = await this.protRepository.save(prot);
    await this.deleteStoredFileAfterSave(id, 'fotoKegiatan', removedUrl);
    return saved;
  }

  async removeVideoKegiatan(
    id: string,
    index: number,
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    if (!prot.videoKegiatan || prot.videoKegiatan.length === 0) {
      throw new BadRequestException('No video kegiatan to remove');
    }

    if (index < 0 || index >= prot.videoKegiatan.length) {
      throw new BadRequestException(`Invalid index: ${index}`);
    }

    const [removedUrl] = prot.videoKegiatan.splice(index, 1);
    const saved = await this.protRepository.save(prot);
    await this.deleteStoredFileAfterSave(id, 'videoKegiatan', removedUrl);
    return saved;
  }

  async addDokumenKurikulum(
    id: string,
    files: Express.Multer.File[],
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    const urls = await Promise.all(
      files.map((file) =>
        this.storageService.uploadFile(file, 'prot/dokumen-kurikulum'),
      ),
    );

    prot.dokumenKurikulum = prot.dokumenKurikulum || [];
    prot.dokumenKurikulum.push(...urls);

    return this.protRepository.save(prot);
  }

  async removeDokumenKurikulum(
    id: string,
    index: number,
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    if (!prot.dokumenKurikulum || prot.dokumenKurikulum.length === 0) {
      throw new BadRequestException('No dokumen kurikulum to remove');
    }

    if (index < 0 || index >= prot.dokumenKurikulum.length) {
      throw new BadRequestException(`Invalid index: ${index}`);
    }

    const [removedUrl] = prot.dokumenKurikulum.splice(index, 1);
    const saved = await this.protRepository.save(prot);
    await this.deleteStoredFileAfterSave(id, 'dokumenKurikulum', removedUrl);
    return saved;
  }

  async addFotoAlat(
    id: string,
    peralatanIndex: number,
    files: Express.Multer.File[],
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    if (
      !prot.peralatan ||
      peralatanIndex < 0 ||
      peralatanIndex >= prot.peralatan.length
    ) {
      throw new BadRequestException(
        `Invalid peralatan index: ${peralatanIndex}`,
      );
    }

    const urls = await Promise.all(
      files.map((file) =>
        this.storageService.uploadFile(file, 'prot/peralatan'),
      ),
    );

    prot.peralatan[peralatanIndex].fotoAlat =
      prot.peralatan[peralatanIndex].fotoAlat || [];
    prot.peralatan[peralatanIndex].fotoAlat.push(...urls);

    return this.protRepository.save(prot);
  }

  async removeFotoAlat(
    id: string,
    peralatanIndex: number,
    fotoIndex: number,
    user: ActingUser,
  ): Promise<PROT> {
    const prot = await this.findOne(id);
    this.assertCanEditMedia(prot, user);

    if (
      !prot.peralatan ||
      peralatanIndex < 0 ||
      peralatanIndex >= prot.peralatan.length
    ) {
      throw new BadRequestException(
        `Invalid peralatan index: ${peralatanIndex}`,
      );
    }

    const fotoAlat = prot.peralatan[peralatanIndex].fotoAlat;
    if (!fotoAlat || fotoAlat.length === 0) {
      throw new BadRequestException('No foto alat to remove');
    }

    if (fotoIndex < 0 || fotoIndex >= fotoAlat.length) {
      throw new BadRequestException(`Invalid foto index: ${fotoIndex}`);
    }

    const [removedUrl] = fotoAlat.splice(fotoIndex, 1);
    const saved = await this.protRepository.save(prot);
    await this.deleteStoredFileAfterSave(id, 'fotoAlat', removedUrl);
    return saved;
  }

  async submitKurasi(
    protId: string,
    userId: string,
    catatan?: string | null,
  ): Promise<PROT> {
    const prot = await this.protRepository.findOne({
      where: { id: protId },
    });

    if (!prot) {
      throw new NotFoundException('PROT tidak ditemukan');
    }

    // Check ownership
    if (prot.created_by !== userId) {
      throw new ForbiddenException('Anda bukan pemilik PROT ini');
    }

    // Check status
    if (prot.status !== PROTStatus.DRAFT) {
      throw new BadRequestException(
        `PROT dengan status ${prot.status} tidak bisa di-submit`,
      );
    }

    // Update status
    prot.status = PROTStatus.DIKURASI;
    prot.submitted_at = new Date();

    await this.protRepository.save(prot);

    // Create queue entry; the kurator's submission note travels with it to
    // the pakar (B7).
    const queue = this.queueRepository.create({
      prot_id: protId,
      priority: 0,
      catatan_kurator: catatan?.trim() || null,
    });

    await this.queueRepository.save(queue);

    return prot;
  }

  async resubmitAfterRevisi(
    protId: string,
    userId: string,
    catatan?: string | null,
  ): Promise<PROT> {
    const prot = await this.protRepository.findOne({
      where: { id: protId },
    });

    if (!prot) {
      throw new NotFoundException('PROT tidak ditemukan');
    }

    // Check ownership
    if (prot.created_by !== userId) {
      throw new ForbiddenException('Anda bukan pemilik PROT ini');
    }

    // Check status
    if (prot.status !== PROTStatus.REVISI) {
      throw new BadRequestException(
        `PROT dengan status ${prot.status} tidak bisa di-resubmit`,
      );
    }

    // Update status
    prot.status = PROTStatus.DIKURASI;
    prot.submitted_at = new Date();

    await this.protRepository.save(prot);

    // Re-create queue entry; since Phase 26 with the contributor's note, like submitKurasi (B7).
    const queue = this.queueRepository.create({
      prot_id: protId,
      priority: 0,
      catatan_kurator: catatan?.trim() || null,
    });

    await this.queueRepository.save(queue);

    return prot;
  }

  /**
   * Phase 26: the publisher must not be the creator (`checkSelfReview`): an admin who created the record needs
   * `overrideReason`, audited before the status changes.
   */
  async publishToArsipNasional(
    protId: string,
    adminId: string,
    options: { role?: UserRole | string; overrideReason?: string | null } = {},
  ): Promise<PROT> {
    const prot = await this.protRepository.findOne({
      where: { id: protId },
    });

    if (!prot) {
      throw new NotFoundException('PROT tidak ditemukan');
    }

    // Check status
    if (prot.status !== PROTStatus.DIVERIFIKASI) {
      throw new BadRequestException(
        `PROT dengan status ${prot.status} tidak bisa dipublish. Harus DIVERIFIKASI dulu.`,
      );
    }

    const selfReview = checkSelfReview({
      creatorId: prot.created_by,
      actor: { id: adminId, role: options.role ?? UserRole.ADMIN_KPOTI },
      step: 'publish',
      overrideReason: options.overrideReason,
    });
    if (selfReview.override) {
      await this.auditRepository.save(
        this.auditRepository.create({
          user_id: adminId,
          action: AUDIT_SELF_REVIEW_OVERRIDE,
          entity_type: 'prot',
          entity_id: protId,
          changes: {
            step: 'publish',
            reason: selfReview.reason,
            statusBefore: prot.status,
          },
        }),
      );
    }

    // Phase 32: the private uploads move to the public prefix (copies first, nothing changes on failure), the status
    // and the stored values switch in one row-locked transaction, the private copies go after the commit.
    const plan = await this.visibility.prepare(prot, 'public');
    let saved: PROT;
    try {
      saved = await this.protRepository.manager.transaction(async (manager) => {
        const locked = await manager.getRepository(PROT).findOne({
          where: { id: protId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!locked || locked.status !== PROTStatus.DIVERIFIKASI) {
          throw new BadRequestException(
            `PROT dengan status ${locked?.status ?? 'unknown'} tidak bisa dipublish. Harus DIVERIFIKASI dulu.`,
          );
        }
        locked.status = PROTStatus.ARSIP_NASIONAL;
        locked.published_by = adminId;
        locked.published_at = new Date();
        await this.visibility.apply(manager, locked, plan);
        return manager.getRepository(PROT).save(locked);
      });
    } catch (error) {
      await this.visibility.abort(plan);
      throw error;
    }
    await this.visibility.finish(plan);
    return saved;
  }

  private async validateDaerahKode(dto: CreatePROTDto): Promise<void> {
    // Cascade validation: if child is provided, parent must be provided and valid
    if (dto.desaKode) {
      if (!dto.kecamatanKode) {
        throw new BadRequestException(
          'kecamatanKode is required when desaKode is provided',
        );
      }
      try {
        await this.daerahService.findByKode(dto.desaKode);
      } catch {
        throw new BadRequestException(`Invalid desaKode: ${dto.desaKode}`);
      }
    }

    if (dto.kecamatanKode) {
      if (!dto.kabkotaKode) {
        throw new BadRequestException(
          'kabkotaKode is required when kecamatanKode is provided',
        );
      }
      try {
        await this.daerahService.findByKode(dto.kecamatanKode);
      } catch {
        throw new BadRequestException(
          `Invalid kecamatanKode: ${dto.kecamatanKode}`,
        );
      }
    }

    if (dto.kabkotaKode) {
      if (!dto.provinsiKode) {
        throw new BadRequestException(
          'provinsiKode is required when kabkotaKode is provided',
        );
      }
      try {
        await this.daerahService.findByKode(dto.kabkotaKode);
      } catch {
        throw new BadRequestException(
          `Invalid kabkotaKode: ${dto.kabkotaKode}`,
        );
      }
    }

    if (dto.provinsiKode) {
      try {
        await this.daerahService.findByKode(dto.provinsiKode);
      } catch {
        throw new BadRequestException(
          `Invalid provinsiKode: ${dto.provinsiKode}`,
        );
      }
    }
  }
}
