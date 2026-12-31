import { getR2Client, getR2Bucket, getR2PublicUrl } from './client';
import {
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import type { UploadFolder } from '@/lib/thumbnails';

/**
 * Model: R2 Storage Operations (MVC - Model Layer)
 * Fungsi-fungsi helper untuk operasi file di Cloudflare R2.
 */

export function sanitizeFilename(filename: string): string {
  const cleaned = filename
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  return cleaned || 'file';
}

export function createStorageKey(folder: UploadFolder, filename: string): string {
  const safeName = sanitizeFilename(filename);
  return `${folder}/${Date.now()}-${safeName}`;
}

export function createCoverKey(filename: string): string {
  return createStorageKey('covers', filename);
}

export function createAvatarKey(filename: string): string {
  return createStorageKey('avatars', filename);
}

export function createContentKey(filename: string): string {
  return createStorageKey('content', filename);
}

export function createPortfolioKey(filename: string): string {
  return createStorageKey('portfolios', filename);
}

export function createCertificateKey(filename: string): string {
  return createStorageKey('certificates', filename);
}

export function createDocumentKey(filename: string): string {
  return createStorageKey('documents', filename);
}

/**
 * Upload file (Buffer) ke R2 bucket
 */
export async function uploadToR2(
  key: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const client = getR2Client();
  const bucket = getR2Bucket();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );
  return getR2PublicUrl(key);
}

/**
 * Download file (Buffer) dari R2 bucket berdasarkan key-nya
 */
export async function getFromR2(key: string): Promise<Buffer> {
  const client = getR2Client();
  const bucket = getR2Bucket();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
  if (!res.Body) {
    throw new Error(`Object "${key}" kosong atau tidak ditemukan`);
  }
  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}

/**
 * Hapus file dari R2 bucket berdasarkan key-nya
 */
export async function deleteFromR2(key: string): Promise<void> {
  const client = getR2Client();
  const bucket = getR2Bucket();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}

export interface R2MediaItem {
  key: string;
  url: string;
  size: number;
  lastModified: Date;
}

/**
 * Ambil semua file yang ada di R2 bucket sesuai prefix folder (dengan pagination).
 */
export async function listR2Files(prefix?: string): Promise<R2MediaItem[]> {
  const client = getR2Client();
  const bucket = getR2Bucket();
  const allItems: R2MediaItem[] = [];
  let continuationToken: string | undefined;

  do {
    const command = new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix || undefined,
      ContinuationToken: continuationToken,
    });

    const response = await client.send(command);

    for (const item of response.Contents ?? []) {
      if (!item.Key) continue;
      allItems.push({
        key: item.Key,
        url: getR2PublicUrl(item.Key),
        size: item.Size ?? 0,
        lastModified: item.LastModified ?? new Date(),
      });
    }

    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
  } while (continuationToken);

  return allItems;
}
