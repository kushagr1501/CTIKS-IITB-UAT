-- Faculty-authored profile sections: a heading, optional sub-heading and description,
-- placed at the top of the page or after one of the standard sections.
CREATE TABLE "faculty_custom_sections" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "subheading" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "placeAfter" TEXT NOT NULL DEFAULT 'top',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "faculty_custom_sections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "faculty_custom_sections_revisionId_displayOrder_id_idx" ON "faculty_custom_sections"("revisionId", "displayOrder", "id");

ALTER TABLE "faculty_custom_sections" ADD CONSTRAINT "faculty_custom_sections_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "faculty_profile_revisions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE faculty_custom_sections ADD CONSTRAINT faculty_custom_section_values_valid
  CHECK ("displayOrder" >= 0 AND char_length(btrim(heading)) > 0
    AND "placeAfter" IN ('top', 'education', 'teaching', 'research', 'experience', 'publications',
      'patents', 'graduated-students', 'current-students', 'contact'));

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ctiks_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON faculty_custom_sections TO ctiks_app;
  END IF;
END $$;
