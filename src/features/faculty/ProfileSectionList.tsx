import { useState, type DragEvent, type ReactNode } from 'react';
import CustomSectionContent from '@/features/people/components/CustomSectionContent';
import { TrashIcon, moveButtonClass } from './AcademicEntries';
import AcademicEntryDialog from './AcademicEntryDialog';
import type { EntryField } from './AcademicEntryFields';
import { collections } from './entry-fields';
import editorStyles from './FacultyProfileEditor.module.css';
import type { AcademicContent } from './profile-schema';
import {
  CUSTOM_SECTION_LIMIT,
  customSectionsFromLayout,
  moveLayoutItem,
  pageLayout,
  profileSections,
  type CustomSectionPlacement,
  type LayoutItem,
  type ProfileSectionId,
} from './profile-sections';
import SectionToggle from './SectionToggle';
import type { RowKeys } from './use-row-keys';

type CustomSection = AcademicContent['customSections'][number];

const { fields, create } = collections.customSections;
const maxLength = (key: keyof CustomSection) => fields.find((field) => field.key === key)?.max;
const headingMax = maxLength('heading');
const subheadingMax = maxLength('subheading');
const descriptionMax = maxLength('description');
const standardLabels = Object.fromEntries(profileSections.map(({ id, label }) => [id, label])) as Record<
  ProfileSectionId,
  string
>;
const placementField: EntryField<CustomSection> = {
  key: 'placeAfter',
  label: 'Where should it go on your page?',
  options: [
    { value: 'top', label: 'At the top of the page' },
    ...profileSections.map(({ id, label }) => ({ value: id, label: `After ${label}` })),
  ],
};

/** The id a custom section's open or closed state is kept under. */
export function customSectionToggleId(rowKey: number) {
  return `custom-${rowKey}`;
}

/** The element id of a custom section, for links to it. */
export function customSectionAnchor(rowKey: number) {
  return `editor-custom-${rowKey}`;
}

function ArrowIcon({ direction }: { direction: 'up' | 'down' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d={direction === 'up' ? 'M12 19V5m-6 6 6-6 6 6' : 'M12 5v14m-6-6 6 6 6-6'}
      />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h4L19 9l-4-4L4 16v4z" />
    </svg>
  );
}

function AddHereButton({ hidden, used, onClick }: { hidden: boolean; used: number; onClick: () => void }) {
  if (hidden) return <li aria-hidden="true" className="h-7" />;
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="flex-1 border-t border-dashed border-[#e8c9c2]" />
      <button
        type="button"
        title={`Custom sections: ${used} of ${CUSTOM_SECTION_LIMIT} used`}
        className="rounded-full border border-dashed border-[#e3b8af] bg-[#fffaf8] px-4 py-1 text-sm font-semibold text-ctiks-red hover:border-ctiks-red hover:bg-white"
        onClick={onClick}
      >
        + Add a section here
      </button>
      <span className="flex-1 border-t border-dashed border-[#e8c9c2]" />
    </li>
  );
}

/**
 * The profile's sections in page order, with the faculty member's own sections among them.
 * Standard sections come from renderStandard; custom ones are added, edited, moved and dragged here.
 */
export default function ProfileSectionList({
  content,
  rowKeys,
  onChange,
  renderStandard,
  isExpanded,
  onExpandedChange,
}: {
  content: AcademicContent;
  /** Keys that follow each custom section as it moves; the section menu links to them too. */
  rowKeys: RowKeys<CustomSection>;
  onChange: (sections: CustomSection[]) => void;
  renderStandard: (id: ProfileSectionId) => ReactNode;
  isExpanded: (id: string) => boolean;
  onExpandedChange: (id: string, expanded: boolean) => void;
}) {
  const sections = content.customSections;
  // The layout gap (0 to layout.length) a new section is being added at, while the add window is open.
  const [adding, setAdding] = useState<number | null>(null);
  // Layout position being dragged, and the gap (0 to layout.length) it would drop into.
  const [dragged, setDragged] = useState<number | null>(null);
  const [gap, setGap] = useState<number | null>(null);
  // Row keys of the custom sections whose fields are open. New sections open ready to fill in.
  const [editing, setEditing] = useState<number[]>([]);
  const layout = pageLayout(sections);
  const full = sections.length >= CUSTOM_SECTION_LIMIT;

  function itemLabel(item: LayoutItem) {
    return item.kind === 'standard'
      ? standardLabels[item.id]
      : sections[item.index].heading.trim() || 'Untitled section';
  }
  function change(next: CustomSection[], nextKeys: number[]) {
    rowKeys.track(next, nextKeys);
    onChange(next);
  }
  function arrange(nextLayout: LayoutItem[]) {
    change(
      customSectionsFromLayout(sections, nextLayout),
      nextLayout.flatMap((item) => (item.kind === 'custom' ? [rowKeys.keys[item.index]] : [])),
    );
  }
  /** The placement a section dropped into this layout gap gets: that of whatever sits above it. */
  function placementAt(gapIndex: number): CustomSectionPlacement {
    const above = layout[gapIndex - 1];
    if (!above) return 'top';
    return above.kind === 'standard' ? above.id : sections[above.index].placeAfter;
  }
  function add(section: CustomSection, gapIndex: number) {
    const added = [...sections, section];
    const addedKeys = [...rowKeys.keys, rowKeys.newKey];
    // Kept at the chosen gap unless the position was changed in the add window.
    const nextLayout =
      section.placeAfter === placementAt(gapIndex)
        ? [
            ...layout.slice(0, gapIndex),
            { kind: 'custom' as const, index: sections.length },
            ...layout.slice(gapIndex),
          ]
        : pageLayout(added);
    setEditing([...editing, rowKeys.newKey]);
    change(
      customSectionsFromLayout(added, nextLayout),
      nextLayout.flatMap((item) => (item.kind === 'custom' ? [addedKeys[item.index]] : [])),
    );
  }
  function remove(index: number, name: string) {
    if (!window.confirm(`Delete the custom section “${name}”?`)) return;
    setEditing(editing.filter((key) => key !== rowKeys.keys[index]));
    change(
      sections.filter((_, position) => position !== index),
      rowKeys.keys.filter((_, position) => position !== index),
    );
  }
  function endDrag() {
    setDragged(null);
    setGap(null);
  }
  function dropTargetProps(position: number) {
    return {
      onDragOver(event: DragEvent<HTMLLIElement>) {
        if (dragged === null) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        const box = event.currentTarget.getBoundingClientRect();
        setGap(event.clientY < box.top + box.height / 2 ? position : position + 1);
      },
      onDrop(event: DragEvent<HTMLLIElement>) {
        if (dragged === null || gap === null) return;
        event.preventDefault();
        const to = gap > dragged ? gap - 1 : gap;
        if (to !== dragged) arrange(moveLayoutItem(layout, dragged, to));
        endDrag();
      },
    };
  }
  function gapClass(position: number) {
    if (dragged === null || gap === null || gap === dragged || gap === dragged + 1) return '';
    if (gap === position) return 'shadow-[0_-4px_0_0] shadow-ctiks-red';
    return gap === layout.length && position === layout.length - 1
      ? 'shadow-[0_4px_0_0] shadow-ctiks-red'
      : '';
  }

  const rows = layout.flatMap((item, position) => {
    const targetProps = dropTargetProps(position);
    const addHere = (
      <AddHereButton
        key={`add-${position}`}
        hidden={full}
        used={sections.length}
        onClick={() => setAdding(position)}
      />
    );
    if (item.kind === 'standard') {
      return [
        addHere,
        <li key={item.id} {...targetProps} className={`min-w-0 ${gapClass(position)}`}>
          {renderStandard(item.id)}
        </li>,
      ];
    }
    const section = sections[item.index];
    const key = rowKeys.keys[item.index];
    const name = itemLabel(item);
    const above = position > 0 ? itemLabel(layout[position - 1]) : null;
    const below = position < layout.length - 1 ? itemLabel(layout[position + 1]) : null;
    const isEditing = editing.includes(key);
    const toggleId = customSectionToggleId(key);
    const expanded = isExpanded(toggleId);
    const fieldId = `customSections-${key}`;
    const update = (value: Partial<CustomSection>) =>
      change(
        sections.map((entry, index) => (index === item.index ? { ...entry, ...value } : entry)),
        rowKeys.keys,
      );
    const moveButtons = (
      <>
        <button
          type="button"
          className={moveButtonClass}
          disabled={!above}
          title={above ? `Move above ${above}` : undefined}
          aria-label={`Move custom section ${name} up`}
          onClick={() => arrange(moveLayoutItem(layout, position, position - 1))}
        >
          <ArrowIcon direction="up" />
          {isEditing && (above ? `Above ${above}` : 'Move up')}
        </button>
        <button
          type="button"
          className={moveButtonClass}
          disabled={!below}
          title={below ? `Move below ${below}` : undefined}
          aria-label={`Move custom section ${name} down`}
          onClick={() => arrange(moveLayoutItem(layout, position, position + 1))}
        >
          <ArrowIcon direction="down" />
          {isEditing && (below ? `Below ${below}` : 'Move down')}
        </button>
      </>
    );
    return [
      addHere,
      <li
        key={`custom-${key}`}
        {...targetProps}
        id={customSectionAnchor(key)}
        data-custom-section={item.index}
        aria-label={`Custom section ${name}`}
        className={`min-w-0 scroll-mt-6 ${editorStyles.collectionWrap} ${dragged === position ? 'opacity-50' : ''} ${gapClass(position)}`}
      >
        <section className="admin-panel">
          <div className="flex flex-wrap items-center gap-2">
            <span
              draggable
              aria-hidden="true"
              title="Drag to move this section"
              className="cursor-grab select-none text-lg leading-none text-[#c2ae8e] hover:text-ctiks-maroon active:cursor-grabbing"
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                // Firefox starts a drag only when it carries data.
                event.dataTransfer.setData('text/plain', name);
                const row = event.currentTarget.closest('li');
                if (row) event.dataTransfer.setDragImage(row, 24, 24);
                setDragged(position);
              }}
              onDragEnd={endDrag}
            >
              ⠿
            </span>
            {isEditing ? (
              <p className="mr-auto pl-1 text-xs font-bold uppercase tracking-[0.12em] text-stone-500">
                Editing · your section
              </p>
            ) : (
              <h2 className="mr-auto min-w-0 font-display text-2xl text-ctiks-maroon">
                <SectionToggle
                  expanded={expanded}
                  controls={`${fieldId}-content`}
                  onToggle={(next) => onExpandedChange(toggleId, next)}
                >
                  {name}
                </SectionToggle>
              </h2>
            )}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {moveButtons}
              {isEditing ? (
                <>
                  <button
                    type="button"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                    aria-label={`Delete custom section ${name}`}
                    title="Delete section"
                    onClick={() => remove(item.index, name)}
                  >
                    <TrashIcon />
                  </button>
                  <button
                    type="button"
                    className="admin-primary min-h-9 !py-2 disabled:!cursor-not-allowed"
                    disabled={!section.heading.trim()}
                    onClick={() => {
                      setEditing(editing.filter((editingKey) => editingKey !== key));
                      onExpandedChange(toggleId, true);
                    }}
                  >
                    Done
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={moveButtonClass}
                  aria-label={`Edit custom section ${name}`}
                  onClick={() => setEditing([...editing, key])}
                >
                  <PencilIcon /> Edit
                </button>
              )}
            </div>
          </div>
          {isEditing ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label htmlFor={`${fieldId}-heading`} className="admin-label">
                Heading *
                <input
                  id={`${fieldId}-heading`}
                  className="admin-input !text-base"
                  value={section.heading}
                  maxLength={headingMax}
                  aria-invalid={!section.heading.trim()}
                  onChange={(event) => update({ heading: event.target.value })}
                />
              </label>
              <label htmlFor={`${fieldId}-subheading`} className="admin-label">
                <span>
                  Sub-heading <span className="font-normal text-stone-500">· optional</span>
                </span>
                <input
                  id={`${fieldId}-subheading`}
                  className="admin-input !text-base"
                  value={section.subheading}
                  maxLength={subheadingMax}
                  onChange={(event) => update({ subheading: event.target.value })}
                />
              </label>
              <div className="sm:col-span-2">
                <label htmlFor={`${fieldId}-description`} className="admin-label">
                  Description
                  <textarea
                    id={`${fieldId}-description`}
                    className="admin-input !text-base"
                    rows={4}
                    value={section.description}
                    maxLength={descriptionMax}
                    aria-describedby={`${fieldId}-hint`}
                    onChange={(event) => update({ description: event.target.value })}
                  />
                </label>
                <p id={`${fieldId}-hint`} className="mt-2 text-sm text-stone-500">
                  Links like https://… or www.… become clickable. Line breaks are kept.
                </p>
              </div>
            </div>
          ) : (
            <div id={`${fieldId}-content`} hidden={!expanded} className="mt-5">
              {section.subheading || section.description ? (
                <CustomSectionContent subheading={section.subheading} description={section.description} />
              ) : (
                <p className="text-stone-500">Only the heading is shown. Click Edit to add a description.</p>
              )}
            </div>
          )}
        </section>
      </li>,
    ];
  });

  return (
    <>
      <ol aria-label="Profile sections in page order" className="flex min-w-0 flex-col">
        {rows}
        <AddHereButton hidden={full} used={sections.length} onClick={() => setAdding(layout.length)} />
      </ol>
      {adding !== null && (
        <AcademicEntryDialog
          name="customSections"
          label="Custom section"
          title="Add a section"
          description={`A section with your own heading. You can add up to ${CUSTOM_SECTION_LIMIT}; ${sections.length} used.`}
          submitLabel="Add section"
          fields={[...fields, placementField]}
          create={() => ({ ...create(), placeAfter: placementAt(adding) })}
          onAdd={(section) => {
            if (!full) add(section, adding);
          }}
          onClose={() => setAdding(null)}
        />
      )}
    </>
  );
}
