import { registerAs } from '@nestjs/config';
import {
  normalizeEndpoint,
  parseBooleanEnv,
} from '../modules/storage/s3-location';

export default registerAs('aws', () => ({
  region: process.env.AWS_REGION || 'ap-southeast-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  s3Bucket: process.env.AWS_S3_BUCKET || 'nusantara-play-storage',
  // Phase 32: local S3 (MinIO) only; both stay unset in production (AWS).
  s3Endpoint: normalizeEndpoint(process.env.S3_ENDPOINT),
  s3ForcePathStyle: parseBooleanEnv(process.env.S3_FORCE_PATH_STYLE),
}));
