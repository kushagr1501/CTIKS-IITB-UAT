import 'server-only';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from '@/server/http/errors';
export { MAX_IMAGE_BYTES, MAX_PDF_BYTES, validateMediaFile } from './media-validation';
export { facultyMediaStem, isOwnedMediaUrl, profilePictureStem, studentPhotoStem } from './media-ownership';

export const localMediaIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const localMediaNamePattern = /^[a-z0-9][a-z0-9-]{0,79}$/i;
export const localMediaExtensions = ['jpg', 'png', 'webp', 'pdf'] as const;
export type LocalMediaExtension = (typeof localMediaExtensions)[number];

export function localMediaEnabled() {
  return process.env.NODE_ENV === 'development' || Boolean(process.env.CTIKS_LOCAL_MEDIA_DIR);
}

export function requireLocalMediaAvailable() {
  if (!localMediaEnabled()) throw new HttpError(404, 'Not found.');
  if (process.env.NODE_ENV !== 'development') return;
  let databaseUrl: URL;
  try {
    databaseUrl = new URL(process.env.DATABASE_URL ?? '');
  } catch {
    throw new HttpError(404, 'Local media uploads require a local PostgreSQL database.');
  }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname)) {
    throw new HttpError(404, 'Local media uploads require a local PostgreSQL database.');
  }
}

export function localMediaDirectory() {
  const configured = process.env.CTIKS_LOCAL_MEDIA_DIR;
  const directory = path.resolve(/*turbopackIgnore: true*/ configured || path.resolve(process.cwd(), '..', 'ctiks-local-media'));
  const projectDirectory = path.resolve(/*turbopackIgnore: true*/ process.cwd());
  if (directory === projectDirectory || directory.startsWith(`${projectDirectory}${path.sep}`)) {
    throw new HttpError(500, 'Local media must be stored outside the project directory.');
  }
  return directory;
}

export async function ensureLocalMediaDirectory() {
  const directory = localMediaDirectory();
  await mkdir(directory, { recursive: true });
  return directory;
}
