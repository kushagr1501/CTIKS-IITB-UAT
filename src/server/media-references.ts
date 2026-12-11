import 'server-only';
import { Prisma } from '@/generated/prisma/client';

/** Checks every table that can show an uploaded file. Add new media columns here. */
export async function isMediaReferenced(database: Prisma.TransactionClient, url: string) {
  const rows = await database.$queryRaw<{ used: boolean }[]>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM "faculty_profiles" WHERE "imageUrl" = ${url}
      UNION ALL SELECT 1 FROM "faculty_profile_revisions" WHERE "imageUrl" = ${url}
      UNION ALL SELECT 1 FROM "faculty_publications" WHERE "url" = ${url}
      UNION ALL SELECT 1 FROM "faculty_patents" WHERE "url" = ${url}
      UNION ALL SELECT 1 FROM "faculty_students" WHERE "imageUrl" = ${url}
      UNION ALL SELECT 1 FROM "activities" WHERE "imageUrl" = ${url} OR "supportingDocumentUrl" = ${url}
      UNION ALL SELECT 1 FROM "research_areas" WHERE "imageUrl" = ${url}
    ) AS "used"
  `);
  return rows[0]?.used ?? true;
}

/**
 * Returns which URLs this profile already uses. Files uploaded before names
 * included the owner can stay in that profile, but this never permits deletion.
 */
export async function mediaUsedByFaculty(database: Prisma.TransactionClient, slug: string, urls: string[]) {
  if (!urls.length) return new Set<string>();
  const rows = await database.$queryRaw<{ url: string }[]>(Prisma.sql`
    WITH own_revisions AS (
      SELECT r."id", r."imageUrl" FROM "faculty_profile_revisions" r
      JOIN "faculty_profiles" f ON f."id" = r."facultyId" WHERE f."slug" = ${slug}
    )
    SELECT DISTINCT used."url" FROM (
      SELECT "imageUrl" AS "url" FROM "faculty_profiles" WHERE "slug" = ${slug}
      UNION ALL SELECT "imageUrl" FROM own_revisions
      UNION ALL SELECT p."url" FROM "faculty_publications" p
        JOIN own_revisions r ON r."id" = p."revisionId"
      UNION ALL SELECT p."url" FROM "faculty_patents" p
        JOIN own_revisions r ON r."id" = p."revisionId"
      UNION ALL SELECT s."imageUrl" FROM "faculty_students" s
        JOIN own_revisions r ON r."id" = s."revisionId"
    ) AS used WHERE used."url" IN (${Prisma.join(urls)})
  `);
  return new Set(rows.map((row) => row.url));
}
