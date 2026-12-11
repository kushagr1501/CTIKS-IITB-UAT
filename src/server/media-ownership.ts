import { createHash, randomUUID } from 'node:crypto';

export function profilePictureStem(slug: string) {
  const fullName = `prof-${slug}-profile-picture`;
  if (fullName.length <= 74) return fullName;
  const digest = createHash('sha256').update(slug).digest('hex').slice(0, 8);
  return `prof-${slug.slice(0, 40).replace(/-+$/g, '')}-${digest}-profile-picture`;
}

function studentPhotoPrefix(slug: string) {
  const digest = createHash('sha256').update(slug).digest('hex').slice(0, 8);
  return `prof-${slug.slice(0, 24).replace(/-+$/g, '')}-${digest}-student-`;
}

export function studentPhotoStem(slug: string, storageName: string) {
  const prefix = studentPhotoPrefix(slug);
  const name = storageName
    .replace(/^student-/i, '')
    .replace(/-photo$/i, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const available = 74 - prefix.length - '-photo'.length;
  return `${prefix}${name.slice(0, available).replace(/-+$/g, '') || 'unnamed'}-photo`;
}

function isOwnedStudentPhotoUrl(slug: string, url: string) {
  return new RegExp(
    `^/api/local-media/${studentPhotoPrefix(slug)}[a-z0-9][a-z0-9-]*-photo(?:-[0-9]+)?\\.(?:jpg|png|webp)$`,
    'i',
  ).test(url);
}

function facultyMediaPrefix(slug: string) {
  const digest = createHash('sha256').update(slug).digest('hex').slice(0, 8);
  return `prof-${slug.slice(0, 24).replace(/-+$/g, '')}-${digest}-`;
}

export function facultyMediaStem(slug: string, storageName: string) {
  const prefix = facultyMediaPrefix(slug);
  const suffix = randomUUID().replace(/-/g, '').slice(0, 16);
  const title = storageName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 74 - prefix.length - suffix.length - 1).replace(/-+$/g, '') || 'file';
  return `${prefix}${title}-${suffix}`;
}

function isOwnedFacultyMediaUrl(slug: string, url: string) {
  return url.startsWith(`/api/local-media/${facultyMediaPrefix(slug)}`) &&
    /^\/api\/local-media\/[a-z0-9][a-z0-9-]{0,79}\.(?:jpg|png|webp|pdf)$/i.test(url);
}

function isOwnedProfilePictureUrl(slug: string, url: string) {
  return new RegExp(
    `^/api/local-media/${profilePictureStem(slug)}(?:-[0-9]+)?\\.(?:jpg|png|webp)$`,
    'i',
  ).test(url);
}

/** True only for files whose generated name belongs to this faculty profile. No profile is exempt. */
export function isOwnedMediaUrl(slug: string, url: string) {
  return (
    isOwnedProfilePictureUrl(slug, url) || isOwnedStudentPhotoUrl(slug, url) || isOwnedFacultyMediaUrl(slug, url)
  );
}
