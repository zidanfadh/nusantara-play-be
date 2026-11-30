import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import {
  isObjectKey,
  keyFromUrl,
  publicUrlFor,
  s3ClientConfig,
  type S3Location,
} from './s3-location';

@Injectable()
export class StorageService {
  private s3Client: S3Client;
  private bucketName: string;
  /** Bucket, region and the optional local endpoint (Phase 32, `s3-location.ts`). */
  readonly location: S3Location;

  constructor(private configService: ConfigService) {
    const region = this.configService.get<string>('aws.region');
    const accessKeyId = this.configService.get<string>('aws.accessKeyId');
    const secretAccessKey = this.configService.get<string>(
      'aws.secretAccessKey',
    );
    const bucketName = this.configService.get<string>('aws.s3Bucket');

    if (!region || !accessKeyId || !secretAccessKey || !bucketName) {
      throw new Error(
        'Missing AWS configuration: AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_S3_BUCKET are required',
      );
    }

    const endpoint = this.configService.get<string>('aws.s3Endpoint');
    this.location = {
      bucket: bucketName,
      region,
      endpoint: endpoint || undefined,
      forcePathStyle:
        this.configService.get<boolean>('aws.s3ForcePathStyle') === true,
    };
    this.s3Client = new S3Client(
      s3ClientConfig(this.location, { accessKeyId, secretAccessKey }),
    );
    this.bucketName = bucketName;
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: string = 'images',
  ): Promise<string> {
    // Validate file
    this.validateFile(file);

    // Generate unique filename
    const fileExtension = file.originalname.split('.').pop();
    const fileName = `${randomUUID()}.${fileExtension}`;
    const key = `${folder}/${fileName}`;

    // Upload to S3
    // Phase 32: legacy multipart files are spooled to disk (legacy-upload.ts) and streamed from there, so the API
    // never holds a whole file in memory; a buffer (memory storage, tests) still works.
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: file.path ? createReadStream(file.path) : file.buffer,
      ContentLength: file.size,
      ContentType: file.mimetype,
      ACL: 'public-read', // All uploads are public
    });

    await this.s3Client.send(command);

    // Return public URL (AWS: https://<bucket>.s3.<region>.amazonaws.com/<key>, unchanged; MinIO: endpoint form)
    return publicUrlFor(this.location, key);
  }

  async deleteFile(fileUrl: string): Promise<void> {
    // Extract key from URL (Phase 32: a stored object key is used as is)
    const key = isObjectKey(fileUrl)
      ? fileUrl
      : this.extractKeyFromUrl(fileUrl);

    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    await this.s3Client.send(command);
  }

  async getPresignedUrl(
    key: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }

  // ---- Phase 32: direct-to-storage uploads (keys, never file bytes in the API) ----

  /** Public URL of a key (only keys under a public prefix answer it anonymously). */
  publicUrl(key: string): string {
    return publicUrlFor(this.location, key);
  }

  /** Key of a URL in our bucket (presigned or public), or null. */
  keyOf(url: string): string | null {
    return keyFromUrl(this.location, url);
  }

  /**
   * A presigned POST for exactly one key: the content type is fixed, the size must be within [1, maxBytes], no ACL
   * field (the object is private; the bucket policy decides what is public), expiry `expiresSeconds` (<= 600).
   */
  async presignPost(
    key: string,
    contentType: string,
    maxBytes: number,
    expiresSeconds: number,
  ): Promise<{ url: string; fields: Record<string, string> }> {
    return createPresignedPost(this.s3Client, {
      Bucket: this.bucketName,
      Key: key,
      Conditions: [
        ['eq', '$key', key],
        ['eq', '$Content-Type', contentType],
        ['content-length-range', 1, maxBytes],
      ],
      Fields: { 'Content-Type': contentType },
      Expires: expiresSeconds,
    });
  }

  /** A presigned GET (owners and reviewers of unpublished records), at most 15 minutes. */
  async presignGet(key: string, expiresSeconds: number): Promise<string> {
    return getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: this.bucketName, Key: key }),
      { expiresIn: Math.min(expiresSeconds, 900) },
    );
  }

  /** Size and content type of an object, or null when it does not exist. */
  async head(
    key: string,
  ): Promise<{ size: number; contentType: string } | null> {
    try {
      const out = await this.s3Client.send(
        new HeadObjectCommand({ Bucket: this.bucketName, Key: key }),
      );
      return {
        size: Number(out.ContentLength ?? 0),
        contentType: (out.ContentType ?? '').toLowerCase(),
      };
    } catch (error) {
      const e = error as {
        name?: string;
        $metadata?: { httpStatusCode?: number };
      };
      if (e?.name === 'NotFound' || e?.$metadata?.httpStatusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  /** The first `length` bytes of an object (ranged GET). */
  async readStart(key: string, length: number): Promise<Uint8Array> {
    const out = await this.s3Client.send(
      new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Range: `bytes=0-${length - 1}`,
      }),
    );
    if (!out.Body) return new Uint8Array();
    return out.Body.transformToByteArray();
  }

  /** Server-side copy inside the bucket (no bytes through the API). No ACL: the bucket policy decides. */
  async copy(sourceKey: string, targetKey: string): Promise<void> {
    await this.s3Client.send(
      new CopyObjectCommand({
        Bucket: this.bucketName,
        Key: targetKey,
        CopySource: `${this.bucketName}/${sourceKey
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`,
        MetadataDirective: 'COPY',
      }),
    );
  }

  /** Deletes a key; deleting a missing key succeeds (S3 semantics), so it is safe to retry. */
  async deleteKey(key: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({ Bucket: this.bucketName, Key: key }),
    );
  }

  private validateFile(file: Express.Multer.File): void {
    const maxSize = 100 * 1024 * 1024; // 100MB
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
      'video/mp4',
      'video/quicktime', // .mov files
    ];

    if (file.size > maxSize) {
      throw new BadRequestException('File size exceeds 100MB limit');
    }

    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `File type ${file.mimetype} is not allowed. Allowed types: ${allowedMimeTypes.join(', ')}`,
      );
    }
  }

  private extractKeyFromUrl(url: string): string {
    // Phase 32: our bucket's URL forms (AWS virtual-hosted, MinIO endpoint), query string ignored.
    const key = keyFromUrl(this.location, url);
    if (key) return key;
    // Legacy fallback, unchanged: https://bucket.s3.region.amazonaws.com/folder/file.jpg -> folder/file.jpg
    const urlParts = url.split('.amazonaws.com/');
    if (urlParts.length < 2) {
      throw new BadRequestException('Invalid S3 URL');
    }
    return urlParts[1];
  }
}
