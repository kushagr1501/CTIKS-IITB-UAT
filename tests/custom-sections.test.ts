import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { academicContentSchema } from '../src/features/faculty/profile-schema';
import {
  CUSTOM_SECTION_LIMIT,
  customSectionPlacements,
  customSectionsFromLayout,
  moveLayoutItem,
  pageLayout,
  profileSections,
  type CustomSectionPlacement,
  type LayoutItem,
} from '../src/features/faculty/profile-sections';

const section = (heading: string, placeAfter: CustomSectionPlacement) => ({
  heading,
  subheading: '',
  description: '',
  placeAfter,
});
const names = (layout: LayoutItem[], custom: { heading: string }[]) =>
  layout.map((item) => (item.kind === 'standard' ? item.id : custom[item.index].heading));

test('the page lists standard sections in order with custom sections after their anchor', () => {
  const custom = [section('Awards', 'education'), section('Welcome', 'top'), section('Talks', 'education')];
  assert.deepEqual(names(pageLayout(custom), custom), [
    'Welcome',
    'education',
    'Awards',
    'Talks',
    ...profileSections.slice(1).map(({ id }) => id),
  ]);
  assert.deepEqual(
    names(pageLayout([]), []),
    profileSections.map(({ id }) => id),
  );
});

test('moving a custom section across a standard section changes where it is placed', () => {
  const custom = [section('Awards', 'education'), section('Talks', 'education')];
  const layout = pageLayout(custom);
  const awards = layout.findIndex((item) => item.kind === 'custom' && item.index === 0);

  const up = customSectionsFromLayout(custom, moveLayoutItem(layout, awards, awards - 1));
  assert.deepEqual(
    up.map(({ heading, placeAfter }) => [heading, placeAfter]),
    [
      ['Awards', 'top'],
      ['Talks', 'education'],
    ],
  );

  const swapped = customSectionsFromLayout(custom, moveLayoutItem(layout, awards, awards + 1));
  assert.deepEqual(
    swapped.map(({ heading, placeAfter }) => [heading, placeAfter]),
    [
      ['Talks', 'education'],
      ['Awards', 'education'],
    ],
  );

  const toEnd = customSectionsFromLayout(custom, moveLayoutItem(layout, awards, layout.length - 1));
  assert.deepEqual(
    toEnd.map(({ heading, placeAfter }) => [heading, placeAfter]),
    [
      ['Talks', 'education'],
      ['Awards', 'contact'],
    ],
  );
});

test('custom sections keep their text when the layout is rebuilt', () => {
  const custom = [
    {
      heading: 'Awards',
      subheading: 'Selected',
      description: 'Line one\nLine two',
      placeAfter: 'patents' as const,
    },
  ];
  assert.deepEqual(customSectionsFromLayout(custom, pageLayout(custom)), custom);
});

test('custom sections need a heading, a known placement and stay within the limit', () => {
  const base = academicContentSchema.parse({
    name: 'Faculty Member',
    designation: '',
    department: 'Centre for Traditional Indian Knowledge and Skills',
    biography: '',
    imageUrl: '',
    websiteUrl: '',
    publicEmail: '',
    interests: '',
    researchTags: [],
    researchOverview: '',
    officeAddress: '',
    publicPhone: '',
    education: [],
    experience: [],
    courses: [],
    publications: [],
    patents: [],
    students: [],
  });
  // Editors opened before custom sections existed still save.
  assert.deepEqual(base.customSections, []);

  const withSections = (customSections: unknown) =>
    academicContentSchema.safeParse({ ...base, customSections });
  const four = Array.from({ length: CUSTOM_SECTION_LIMIT }, (_, index) => section(`Section ${index}`, 'top'));
  assert.equal(withSections(four).success, true);
  assert.equal(withSections([...four, section('Fifth', 'top')]).success, false);
  assert.equal(withSections([section('   ', 'top')]).success, false);
  assert.equal(withSections([{ ...section('Awards', 'top'), placeAfter: 'header' }]).success, false);
  assert.equal(
    withSections([{ ...section('Awards', 'top'), imageUrl: 'https://example.com/x.png' }]).success,
    false,
  );

  const trimmed = withSections([{ ...section('  Awards  ', 'top'), subheading: ' Selected ' }]);
  assert.equal(trimmed.success && trimmed.data.customSections[0].heading, 'Awards');
});

test('placements match the standard sections and the database check', () => {
  assert.deepEqual(customSectionPlacements, ['top', ...profileSections.map(({ id }) => id)]);
  const migration = readFileSync(
    new URL('../prisma/migrations/20261223120000_faculty_custom_sections/migration.sql', import.meta.url),
    'utf8',
  );
  const allowed = migration
    .match(/"placeAfter" IN \(([^)]*)\)/)?.[1]
    .match(/'[^']+'/g)
    ?.map((value) => value.slice(1, -1));
  assert.deepEqual(allowed, [...customSectionPlacements]);
});
