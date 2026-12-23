import { useState } from 'react';
import AcademicEntryFields, { type EntryField, type EntryValue } from './AcademicEntryFields';
import AcademicEntryDialog, { type AcademicCollection } from './AcademicEntryDialog';
import AcademicCsvImport, { type ImportedEntry } from './AcademicCsvImport';
import SectionToggle from './SectionToggle';
import { useRowKeys } from './use-row-keys';
export type { EntryField } from './AcademicEntryFields';

function Entry<T extends Record<string, EntryValue>>({
  name,
  row,
  fields,
  id,
  title,
  onChange,
  onLocalMediaUploaded,
  allowLocalUploads,
}: {
  name: AcademicCollection;
  row: T;
  fields: EntryField<T>[];
  id: string;
  title: string;
  onChange: (row: T) => void;
  onLocalMediaUploaded?: (url: string) => void;
  allowLocalUploads: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      open={open}
      className="min-w-0 rounded-lg border border-stone-200 bg-white"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer break-words px-4 py-3 text-base font-medium text-stone-800">
        {title}
      </summary>
      {open && (
        <div className="border-t border-stone-100 p-4">
          <AcademicEntryFields
            row={row}
            fields={fields}
            id={id}
            collection={name}
            onChange={onChange}
            onLocalMediaUploaded={onLocalMediaUploaded}
            allowLocalUploads={allowLocalUploads}
          />
        </div>
      )}
    </details>
  );
}

export const moveButtonClass =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:border-stone-200 disabled:bg-stone-50 disabled:text-stone-400 disabled:hover:bg-stone-50';

const deleteButtonClass =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:border-red-300 hover:bg-red-100';

export function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      className="h-4 w-4"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"
      />
    </svg>
  );
}

export default function AcademicEntries<T extends Record<string, EntryValue>>({
  name,
  sectionId,
  label,
  rows,
  fields,
  create,
  onChange,
  onLocalMediaUploaded,
  limit,
  allowLocalUploads = false,
  expanded = true,
  onExpandedChange,
}: {
  name: AcademicCollection;
  sectionId?: string;
  label: string;
  rows: T[];
  fields: EntryField<T>[];
  create: () => T;
  onChange: (rows: T[]) => void;
  onLocalMediaUploaded?: (url: string) => void;
  limit: number;
  allowLocalUploads?: boolean;
  /** Whether the entries show; leave out onExpandedChange to keep them always shown. */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
}) {
  const [adding, setAdding] = useState(false);
  const rowKeys = useRowKeys(rows);
  const keys = rowKeys.keys;

  function change(next: T[], nextKeys: number[]) {
    rowKeys.track(next, nextKeys);
    onChange(next);
  }
  function move(from: number, to: number) {
    const next = [...rows];
    const nextKeys = [...keys];
    next.splice(to, 0, ...next.splice(from, 1));
    nextKeys.splice(to, 0, ...nextKeys.splice(from, 1));
    change(next, nextKeys);
  }
  const id = sectionId ?? `editor-${name}`;
  const heading = (
    <>
      {label} <span className="text-base font-normal text-stone-500">({rows.length})</span>
    </>
  );
  return (
    <section id={id} className="admin-panel scroll-mt-6">
      <div
        className={`grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center ${expanded ? 'mb-5' : ''}`}
      >
        <h2 className="font-display text-2xl text-ctiks-maroon">
          {onExpandedChange ? (
            <SectionToggle expanded={expanded} controls={`${id}-entries`} onToggle={onExpandedChange}>
              {heading}
            </SectionToggle>
          ) : (
            heading
          )}
        </h2>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          {(name === 'publications' || name === 'patents') && (
            <AcademicCsvImport
              collection={name}
              existing={rows as unknown as ImportedEntry[]}
              limit={limit}
              onImport={(entries) => {
                onChange(entries as unknown as T[]);
                onExpandedChange?.(true);
              }}
            />
          )}
          {(name === 'publications' || name === 'patents') && rows.length > 0 && (
            <button
              type="button"
              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              onClick={() => {
                if (
                  window.confirm(`Remove all ${rows.length} ${label.toLowerCase()} entries from this draft?`)
                )
                  onChange([]);
              }}
            >
              Remove all
            </button>
          )}
          <button
            type="button"
            className="admin-primary min-h-9 border border-transparent !py-2 disabled:!cursor-not-allowed"
            disabled={rows.length >= limit}
            onClick={() => setAdding(true)}
          >
            Add entry
          </button>
        </div>
      </div>
      {/* A closed section builds none of its rows, so long lists cost nothing until opened. */}
      <div id={`${id}-entries`} hidden={!expanded}>
        {expanded && !rows.length && <p className="text-base text-stone-600">No entries added.</p>}
        {expanded && rows.length > 0 && (
          <ol className="space-y-4">
            {rows.map((row, index) => (
              <li key={keys[index]} className="min-w-0">
                <Entry
                  name={name}
                  row={row}
                  fields={fields}
                  id={`${name}-${index}`}
                  title={`${index + 1}. ${String(row.title || row.name || 'New entry')}`}
                  onLocalMediaUploaded={onLocalMediaUploaded}
                  allowLocalUploads={allowLocalUploads}
                  onChange={(value) =>
                    onChange(rows.map((entry, position) => (position === index ? value : entry)))
                  }
                />
                <div className="mt-2 flex flex-wrap justify-end gap-2 text-sm">
                  <button
                    type="button"
                    className={moveButtonClass}
                    disabled={index === 0}
                    aria-label={`Move ${label} entry ${index + 1} to the top`}
                    onClick={() => move(index, 0)}
                  >
                    <span aria-hidden="true">⤒</span> Move to top
                  </button>
                  <button
                    type="button"
                    className={moveButtonClass}
                    disabled={index === 0}
                    aria-label={`Move ${label} entry ${index + 1} up`}
                    onClick={() => move(index, index - 1)}
                  >
                    <span aria-hidden="true">↑</span> Move up
                  </button>
                  <button
                    type="button"
                    className={moveButtonClass}
                    disabled={index === rows.length - 1}
                    aria-label={`Move ${label} entry ${index + 1} down`}
                    onClick={() => move(index, index + 1)}
                  >
                    <span aria-hidden="true">↓</span> Move down
                  </button>
                  <button
                    type="button"
                    className={moveButtonClass}
                    disabled={index === rows.length - 1}
                    aria-label={`Move ${label} entry ${index + 1} to the bottom`}
                    onClick={() => move(index, rows.length - 1)}
                  >
                    <span aria-hidden="true">⤓</span> Move to bottom
                  </button>
                  <button
                    type="button"
                    className={deleteButtonClass}
                    aria-label={`Delete ${label} entry ${index + 1}`}
                    onClick={() => {
                      if (window.confirm(`Delete this ${label.toLowerCase()} entry?`))
                        change(
                          rows.filter((_, position) => position !== index),
                          keys.filter((_, position) => position !== index),
                        );
                    }}
                  >
                    <TrashIcon /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      {adding && (
        <AcademicEntryDialog
          name={name}
          label={label}
          fields={fields}
          allowLocalUploads={allowLocalUploads}
          onLocalMediaUploaded={onLocalMediaUploaded}
          create={create}
          onAdd={(row) => {
            // New entries are usually the latest ones, so they go first.
            if (rows.length >= limit) return;
            change([row, ...rows], [rowKeys.newKey, ...keys]);
            onExpandedChange?.(true);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  );
}
