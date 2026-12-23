Read this if you are working on own-profile editing.

# Own-profile editing

Core faculty edit their own content. Autosave saves a private draft after typing pauses; publishing is
separate.

Tool terms: [glossary](../../../docs/GLOSSARY.md).

## Open these first

| Path in this folder        | Role                                                              |
| -------------------------- | ----------------------------------------------------------------- |
| `FacultyProfileEditor.tsx` | The editing page: introduction, sections and which ones are open. |
| `use-faculty-draft.ts`     | Content state, save requests, autosave, and media cleanup.        |
| `FacultyEditorActions.tsx` | Status and action bar presentation.                               |
| `ProfileSectionList.tsx`   | Sections in page order; adds, edits and moves custom sections.    |
| `profile-sections.ts`      | Standard section order and custom section placement.              |
| `faculty-text-field.tsx`   | Text field rendering.                                             |
| `AcademicEntries.tsx`      | Repeatable academic rows.                                         |
| `AcademicCsvImport.tsx`    | CSV templates, preview, validation, and import.                   |
| `profile-schema.ts`        | Runtime academic content validation.                              |

## Connections and gotchas

Keep the 1.5-second debounce, version counters, and private-draft semantics intact. Autosave leaves the
form usable and keeps the text as typed; only discarding replaces it with the saved copy. Up to four custom
sections each sit at the top or after a standard section (`placeAfter`); the database check lists the same
placements as `profile-sections.ts`. CSV import replaces or
adds rows only after confirmation, skipping same-title, same-year duplicates. Media upload is development-only; PDF uploads are currently restricted to the
Vijayaraghavan M. Chariar profile.

These notes describe code responsibility. Ask your mentor for the human reviewer assigned to this area; the
repository does not name one.

Next: [Codebase map](../../../docs/CODEBASE_MAP.md) and [Testing](../../../docs/TESTING.md).
