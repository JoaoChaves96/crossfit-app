import { Logger } from '@nestjs/common';
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AvatarStorage } from './storage.types';

const UPLOAD_URL_TTL_SECONDS = 300;

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Set when the bucket was created in a jurisdiction (e.g. 'eu'): those buckets live on their own endpoint host. */
  jurisdiction?: string;
}

export class R2Storage implements AvatarStorage {
  private readonly logger = new Logger(R2Storage.name);
  private readonly client: S3Client;

  constructor(private readonly config: R2Config) {
    this.client = new S3Client({
      region: 'auto',
      // Newer SDKs sign a CRC32 of an empty body into the URL, which R2 then rejects against the real file.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      endpoint: `https://${config.accountId}${config.jurisdiction ? `.${config.jurisdiction}` : ''}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  presignUpload(
    key: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<string> {
    // Signing ContentLength is what enforces the size cap: R2 rejects a body of any other length.
    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: sizeBytes,
    });
    return getSignedUrl(this.client, command, {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
    });
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }),
      );
    } catch (error) {
      this.logger.warn(`Could not delete ${key}: ${(error as Error).message}`);
    }
  }
}
