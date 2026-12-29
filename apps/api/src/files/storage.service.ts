import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthUser, MAX_DOCUMENT_BYTES, PresignInput } from '@sportex/shared';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'fs/promises';
import { connect } from 'net';
import { dirname, resolve, sep } from 'path';
import { forbidden, invalid } from '../common/errors';

export interface UploadTarget {
  fileKey: string;
  url: string;
  fields: Record<string, string>;
}

const SIGNATURES: Record<string, number[]> = {
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
  'application/pdf': [0x25, 0x50, 0x44, 0x46],
};

/** Does the content really have the type it claims? */
export function looksLike(mimeType: string, bytes: Buffer): boolean {
  const wanted = SIGNATURES[mimeType];
  return Boolean(wanted) && wanted.every((b, i) => bytes[i] === b);
}

/** Private file storage. S3 or MinIO by default, a local folder for work without Docker. */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3?: S3Client;
  private readonly bucket: string;
  private readonly localRoot: string;

  constructor(private readonly config: ConfigService) {
    this.bucket = config.get<string>('S3_BUCKET', 'sportex-files');
    this.localRoot = resolve(config.get<string>('STORAGE_LOCAL_DIR', '.local-storage'));
    if (this.isLocal) return;
    this.s3 = new S3Client({
      region: config.get<string>('S3_REGION', 'eu-central-1'),
      endpoint: config.get<string>('S3_ENDPOINT') || undefined,
      forcePathStyle: config.get('S3_FORCE_PATH_STYLE') === 'true',
      credentials: {
        accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY'),
        secretAccessKey: config.getOrThrow<string>('S3_SECRET_KEY'),
      },
    });
  }

  get isLocal() {
    return this.config.get('STORAGE_DRIVER') === 'local';
  }

  /** A form upload that the storage refuses when the type or the size differs. */
  async createUpload(user: AuthUser, input: PresignInput): Promise<UploadTarget> {
    const name = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
    const fileKey = `${this.prefixOf(user)}${randomUUID()}-${name}`;
    if (this.isLocal) {
      const expires = String(Date.now() + 5 * 60_000);
      const base = this.config.get<string>('API_PUBLIC_URL', 'http://localhost:3001/api/v1');
      return {
        fileKey,
        url: `${base}/files/local`,
        fields: {
          key: fileKey,
          'Content-Type': input.mimeType,
          expires,
          signature: this.sign(fileKey, input.mimeType, expires),
        },
      };
    }
    const { url, fields } = await createPresignedPost(this.s3!, {
      Bucket: this.bucket,
      Key: fileKey,
      Conditions: [['content-length-range', 1, MAX_DOCUMENT_BYTES]],
      Fields: { 'Content-Type': input.mimeType },
      Expires: 300,
    });
    // Phones reach the storage by another address than the API does inside Docker.
    const publicUrl = this.config.get<string>('S3_PUBLIC_ENDPOINT');
    const endpoint = this.config.get<string>('S3_ENDPOINT');
    return {
      fileKey,
      url: publicUrl && endpoint ? url.replace(endpoint, publicUrl) : url,
      fields,
    };
  }

  async saveLocal(fields: Record<string, string>, bytes: Buffer) {
    const { key = '', expires = '0', signature = '' } = fields;
    const mime = fields['Content-Type'] ?? '';
    const expected = Buffer.from(this.sign(key, mime, expires));
    const given = Buffer.from(signature);
    const valid = given.length === expected.length && timingSafeEqual(given, expected);
    if (!this.isLocal || !valid || Number(expires) < Date.now()) {
      throw forbidden('This upload link is not valid any more');
    }
    const path = this.localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  }

  /** Makes sure that a file belongs to the caller and really arrived. */
  async assertUploaded(user: AuthUser, fileKey: string) {
    if (!fileKey.startsWith(this.prefixOf(user)) || fileKey.includes('..')) {
      throw forbidden('This file belongs to another account');
    }
    try {
      const size = this.isLocal
        ? (await stat(this.localPath(fileKey))).size
        : (await this.s3!.send(new HeadObjectCommand({ Bucket: this.bucket, Key: fileKey })))
            .ContentLength;
      if (!size || size > MAX_DOCUMENT_BYTES) throw new Error('size');
      return size;
    } catch {
      throw invalid('A file did not finish uploading. Please attach it again.', 'documents');
    }
  }

  async read(fileKey: string): Promise<Buffer> {
    if (this.isLocal) return readFile(this.localPath(fileKey));
    const res = await this.s3!.send(new GetObjectCommand({ Bucket: this.bucket, Key: fileKey }));
    return Buffer.from(await res.Body!.transformToByteArray());
  }

  async remove(fileKey: string) {
    if (this.isLocal) await rm(this.localPath(fileKey), { force: true });
    else await this.s3!.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: fileKey }));
  }

  /** Checks the real file type, then asks ClamAV when one is configured. */
  async scan(fileKey: string, mimeType: string): Promise<'CLEAN' | 'INFECTED' | 'PENDING'> {
    try {
      const bytes = await this.read(fileKey);
      if (!looksLike(mimeType, bytes)) return 'INFECTED';
      const host = this.config.get<string>('CLAMAV_HOST');
      if (!host) return 'CLEAN';
      return (await this.askClamAv(host, bytes)) ? 'CLEAN' : 'INFECTED';
    } catch (err) {
      // Stays pending, so nobody can open it. The scan job tries again.
      this.logger.warn(`Scan of a file failed: ${(err as Error).message}`);
      return 'PENDING';
    }
  }

  private askClamAv(host: string, bytes: Buffer): Promise<boolean> {
    return new Promise((done, fail) => {
      const socket = connect(Number(this.config.get('CLAMAV_PORT', 3310)), host);
      let answer = '';
      socket.setTimeout(20_000, () => socket.destroy(new Error('ClamAV timed out')));
      socket.on('error', fail);
      socket.on('data', (d) => (answer += d.toString()));
      socket.on('end', () => {
        if (answer.includes('FOUND')) return done(false);
        return answer.includes('OK') ? done(true) : fail(new Error(`ClamAV: ${answer}`));
      });
      socket.on('connect', () => {
        const size = Buffer.alloc(4);
        size.writeUInt32BE(bytes.length);
        socket.write(Buffer.concat([Buffer.from('zINSTREAM\0'), size, bytes, Buffer.alloc(4)]));
      });
    });
  }

  private prefixOf(user: AuthUser) {
    return `${user.clubId}/${user.id}/`;
  }

  private localPath(key: string) {
    const path = resolve(this.localRoot, key);
    if (!path.startsWith(this.localRoot + sep)) throw forbidden('Invalid file name');
    return path;
  }

  private sign(...parts: string[]) {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_ACCESS_SECRET'))
      .update(`upload:${parts.join('|')}`)
      .digest('hex');
  }
}
