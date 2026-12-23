// The standard sections of a faculty profile, in the order the public page shows them.
export const profileSections = [
  { id: 'education', label: 'Education' },
  { id: 'teaching', label: 'Teaching' },
  { id: 'research', label: 'Research areas' },
  { id: 'experience', label: 'Work experience' },
  { id: 'publications', label: 'Publications' },
  { id: 'patents', label: 'Patents' },
  { id: 'graduated-students', label: 'Graduated students' },
  { id: 'current-students', label: 'Current students' },
  { id: 'contact', label: 'Office & contact' },
] as const;

export type ProfileSectionId = (typeof profileSections)[number]['id'];

export const CUSTOM_SECTION_LIMIT = 4;

// A custom section sits at the top of the page or right after one standard section.
// Keep this list in step with the faculty_custom_sections placement check in the database.
export const customSectionPlacements = [
  'top',
  'education',
  'teaching',
  'research',
  'experience',
  'publications',
  'patents',
  'graduated-students',
  'current-students',
  'contact',
] as const satisfies readonly ('top' | ProfileSectionId)[];

export type CustomSectionPlacement = (typeof customSectionPlacements)[number];

export type LayoutItem = { kind: 'standard'; id: ProfileSectionId } | { kind: 'custom'; index: number };

/**
 * The whole page in order: custom sections placed at the top, then each standard
 * section followed by the custom sections placed after it, in their saved order.
 */
export function pageLayout(custom: readonly { placeAfter: string }[]): LayoutItem[] {
  const placedAfter = (placement: string) =>
    custom.flatMap((section, index) =>
      section.placeAfter === placement ? [{ kind: 'custom' as const, index }] : [],
    );
  return [
    ...placedAfter('top'),
    ...profileSections.flatMap(({ id }) => [{ kind: 'standard' as const, id }, ...placedAfter(id)]),
  ];
}

/** Read the custom sections back out of a reordered layout, each placed after the standard section above it. */
export function customSectionsFromLayout<T extends { placeAfter: CustomSectionPlacement }>(
  custom: readonly T[],
  layout: readonly LayoutItem[],
): T[] {
  let placeAfter: CustomSectionPlacement = 'top';
  return layout.flatMap((item) => {
    if (item.kind === 'standard') {
      placeAfter = item.id;
      return [];
    }
    return [{ ...custom[item.index], placeAfter }];
  });
}

export function moveLayoutItem(layout: readonly LayoutItem[], from: number, to: number): LayoutItem[] {
  const next = [...layout];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
