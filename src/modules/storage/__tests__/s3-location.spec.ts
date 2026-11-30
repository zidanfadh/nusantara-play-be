import {
  bucketBaseUrl,
  isObjectKey,
  keyFromUrl,
  normalizeEndpoint,
  parseBooleanEnv,
  publicUrlFor,
  s3ClientConfig,
  type S3Location,
} from '../s3-location';

const AWS: S3Location = {
  bucket: 'nusantara-play-storage',
  region: 'ap-southeast-2',
  forcePathStyle: false,
};
const MINIO: S3Location = {
  bucket: 'nusantara-play-dev',
  region: 'ap-southeast-1',
  endpoint: 'http://127.0.0.1:9000',
  forcePathStyle: true,
};

describe('s3-location', () => {
  it('keeps the production URL format unchanged (no endpoint)', () => {
    expect(publicUrlFor(AWS, 'prot/foto-kegiatan/a.jpg')).toBe(
      'https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/prot/foto-kegiatan/a.jpg',
    );
    expect(
      s3ClientConfig(AWS, { accessKeyId: 'a', secretAccessKey: 'b' }),
    ).toEqual({
      region: 'ap-southeast-2',
      credentials: { accessKeyId: 'a', secretAccessKey: 'b' },
      forcePathStyle: false,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  });

  it('uses the endpoint and path style for MinIO', () => {
    expect(bucketBaseUrl(MINIO)).toBe(
      'http://127.0.0.1:9000/nusantara-play-dev',
    );
    expect(publicUrlFor(MINIO, 'prot/x/a.png')).toBe(
      'http://127.0.0.1:9000/nusantara-play-dev/prot/x/a.png',
    );
    const cfg = s3ClientConfig(MINIO, {
      accessKeyId: 'a',
      secretAccessKey: 'b',
    });
    expect(cfg.endpoint).toBe('http://127.0.0.1:9000');
    expect(cfg.forcePathStyle).toBe(true);
    expect(bucketBaseUrl({ ...MINIO, forcePathStyle: false })).toBe(
      'http://nusantara-play-dev.127.0.0.1:9000',
    );
  });

  it('maps our URLs (also presigned ones) back to keys and refuses foreign ones', () => {
    expect(
      keyFromUrl(
        AWS,
        'https://nusantara-play-storage.s3.ap-southeast-2.amazonaws.com/prot/a/b.jpg',
      ),
    ).toBe('prot/a/b.jpg');
    expect(
      keyFromUrl(
        AWS,
        'https://nusantara-play-storage.s3.amazonaws.com/prot/a/b.jpg?X-Amz-Signature=1',
      ),
    ).toBe('prot/a/b.jpg');
    expect(
      keyFromUrl(
        MINIO,
        'http://127.0.0.1:9000/nusantara-play-dev/pending/prot/1/c.pdf?X-Amz-Date=2',
      ),
    ).toBe('pending/prot/1/c.pdf');
    expect(
      keyFromUrl(
        AWS,
        'https://other-bucket.s3.ap-southeast-2.amazonaws.com/prot/a.jpg',
      ),
    ).toBeNull();
    expect(
      keyFromUrl(AWS, 'https://evil.example/nusantara-play-storage/prot/a.jpg'),
    ).toBeNull();
    expect(
      keyFromUrl(MINIO, 'http://127.0.0.1:9000/other/prot/a.jpg'),
    ).toBeNull();
    expect(keyFromUrl(AWS, 'not a url')).toBeNull();
  });

  it('parses the env values', () => {
    expect(normalizeEndpoint('http://127.0.0.1:9000/')).toBe(
      'http://127.0.0.1:9000',
    );
    expect(normalizeEndpoint('')).toBeUndefined();
    expect(normalizeEndpoint('ftp://x')).toBeUndefined();
    expect(normalizeEndpoint('http://x/?a=1')).toBeUndefined();
    expect(parseBooleanEnv('true')).toBe(true);
    expect(parseBooleanEnv('1')).toBe(true);
    expect(parseBooleanEnv(undefined)).toBe(false);
    expect(parseBooleanEnv('no')).toBe(false);
  });

  it('tells object keys from URLs', () => {
    expect(isObjectKey('pending/prot/1/a.jpg')).toBe(true);
    expect(isObjectKey('https://x/y.jpg')).toBe(false);
    expect(
      isObjectKey('http://localhost:3001/jelajah/demo/foto-contoh.svg'),
    ).toBe(false);
    expect(isObjectKey('../etc/passwd')).toBe(false);
    expect(isObjectKey('a//b')).toBe(false);
    expect(isObjectKey('')).toBe(false);
    expect(isObjectKey(42)).toBe(false);
  });
});
