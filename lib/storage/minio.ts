import type { StorageProvider } from './types'
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectsCommand,
  type ObjectIdentifier,
} from '@aws-sdk/client-s3'

function getClient(): S3Client {
  const ssl = process.env.MINIO_USE_SSL === 'true'
  return new S3Client({
    endpoint: `http${ssl ? 's' : ''}://${process.env.MINIO_ENDPOINT || 'localhost'}:${process.env.MINIO_PORT || '9000'}`,
    region: 'us-east-1',
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY || '',
      secretAccessKey: process.env.MINIO_SECRET_KEY || '',
    },
    forcePathStyle: true,
  })
}

export class MinioStorageProvider implements StorageProvider {
  async upload(
    bucket: string,
    filePath: string,
    file: File | Buffer
  ): Promise<{ url?: string; error?: string }> {
    try {
      const client = getClient()
      const buffer = Buffer.isBuffer(file)
        ? file
        : Buffer.from(await (file as File).arrayBuffer())
      const contentType = Buffer.isBuffer(file)
        ? 'application/octet-stream'
        : (file as File).type

      await client.send(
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

  async delete(bucket: string, paths: string[]): Promise<{ error?: string }> {
    try {
      const client = getClient()
      const objects: ObjectIdentifier[] = paths.map((Key) => ({ Key }))
      await client.send(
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
