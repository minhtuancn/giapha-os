import { StorageObjectTooLargeError, type StorageDownloadOptions, type StorageProvider } from './types'
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectsCommand,
  type ObjectIdentifier,
} from '@aws-sdk/client-s3'

export class MinioStorageProvider implements StorageProvider {
  private readonly client: S3Client

  constructor() {
    const ssl = process.env.MINIO_USE_SSL === 'true'
    this.client = new S3Client({
      endpoint: `http${ssl ? 's' : ''}://${process.env.MINIO_ENDPOINT || 'localhost'}:${process.env.MINIO_PORT || '9000'}`,
      region: 'us-east-1',
      credentials: {
        accessKeyId: process.env.MINIO_ACCESS_KEY || '',
        secretAccessKey: process.env.MINIO_SECRET_KEY || '',
      },
      forcePathStyle: true,
    })
  }

  async upload(
    bucket: string,
    filePath: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    try {
      const buffer = Buffer.isBuffer(file)
        ? file
        : Buffer.from(await (file as File).arrayBuffer())
      const contentType = Buffer.isBuffer(file)
        ? 'application/octet-stream'
        : (file as File).type

      await this.client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: filePath,
          Body: buffer,
          ContentType: contentType,
        })
      )

      return { url: this.getPublicUrl(bucket, filePath) }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Upload failed' }
    }
  }

  async download(bucket: string, filePath: string, options?: StorageDownloadOptions) {
    const result = await this.client.send(new GetObjectCommand({ Bucket: bucket, Key: filePath }));
    if (options?.maxBytes !== undefined && result.ContentLength !== undefined && result.ContentLength > options.maxBytes) {
      throw new StorageObjectTooLargeError();
    }
    if (!result.Body || typeof result.Body.transformToWebStream !== "function") {
      throw new Error("Storage object has no readable body");
    }

    return {
      body: result.Body.transformToWebStream() as ReadableStream<Uint8Array>,
      contentType: result.ContentType,
      contentLength: result.ContentLength,
    };
  }

  async delete(bucket: string, paths: string[]): Promise<{ error?: string }> {
    try {
      const objects: ObjectIdentifier[] = paths.map((Key) => ({ Key }))
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: objects, Quiet: true },
        })
      )
      return {}
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Delete failed' }
    }
  }

  getPublicUrl(bucket: string, filePath: string): string {
    const base = (process.env.MINIO_PUBLIC_URL || '').replace(/\/$/, '')
    return `${base}/${bucket}/${filePath}`
  }
}
