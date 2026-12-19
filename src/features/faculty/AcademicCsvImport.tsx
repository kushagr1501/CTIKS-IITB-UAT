'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { mergeImport, type ImportMode } from './import-merge';
import { academicContentSchema, type AcademicContent } from './profile-schema';

type ImportableCollection = 'publications' | 'patents';
type Publication = AcademicContent['publications'][number];
type Patent = AcademicContent['patents'][number];
export type ImportedEntry = Publication | Patent;
type CsvColumn = { header: string; key: string };

const columns: Record<ImportableCollection, CsvColumn[]> = {
  publications: [
    { header: 'Title', key: 'title' },
    { header: 'Type [Journal article / Conference paper / Book / Book chapter / Research monograph]', key: 'type' },
    { header: 'Authors', key: 'authors' },
    { header: 'Where was it published?', key: 'venue' },
    { header: 'Year', key: 'year' },
    { header: 'DOI', key: 'doi' },
    { header: 'Publication link (HTTPS)', key: 'url' },
    { header: 'Full citation', key: 'citation' },
  ],
  patents: [
    { header: 'Title', key: 'title' },
    { header: 'Inventors', key: 'inventors' },
    { header: 'Patent number', key: 'identifier' },
    { header: 'Status', key: 'status' },
    { header: 'Year', key: 'year' },
    { header: 'Patent link (HTTPS)', key: 'url' },
    { header: 'Description', key: 'description' },
  ],
};

const publicationTypes: Record<string, Publication['type']> = {
  JOURNAL_ARTICLE: 'JOURNAL_ARTICLE',
  'JOURNAL ARTICLE': 'JOURNAL_ARTICLE',
  CONFERENCE_PAPER: 'CONFERENCE_PAPER',
  'CONFERENCE PAPER': 'CONFERENCE_PAPER',
  BOOK: 'BOOK',
  BOOK_CHAPTER: 'BOOK_CHAPTER',
  'BOOK CHAPTER': 'BOOK_CHAPTER',
  RESEARCH_MONOGRAPH: 'RESEARCH_MONOGRAPH',
  'RESEARCH MONOGRAPH': 'RESEARCH_MONOGRAPH',
};

function parseCsv(source: string): string[][] {
  const text = source.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closedQuote = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        field += character;
      }
      continue;
    }

    if (closedQuote) {
      if (character === ',') {
        row.push(field);
        field = '';
        closedQuote = false;
      } else if (character === '\n' || character === '\r') {
        if (character === '\r' && text[index + 1] === '\n') index += 1;
        row.push(field);
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
        field = '';
        closedQuote = false;
      } else if (character !== ' ' && character !== '\t') {
        throw new Error(`Unexpected character after a quoted value near row ${rows.length + 1}.`);
      }
      continue;
    }

    if (character === '"') {
      if (field.length) throw new Error(`Unexpected quote near row ${rows.length + 1}.`);
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error(`A quoted value is not closed near row ${rows.length + 1}.`);
  row.push(field);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

function normalizeHeader(value: string) {
  return value.trim().toLocaleLowerCase();
}

function makeTemplate(collection: ImportableCollection) {
  const header = columns[collection].map(({ header: title }) => `"${title.replaceAll('"', '""')}"`).join(',');
  return `${header}\r\n`;
}

function downloadTemplate(collection: ImportableCollection) {
  const blob = new Blob([makeTemplate(collection)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ctiks-${collection}-template.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvRowsToEntries(collection: ImportableCollection, rows: string[][]): ImportedEntry[] {
  const expected = columns[collection];
  const maximumRows = collection === 'publications' ? 500 : 100;
  if (rows.length - 1 > maximumRows) {
    throw new Error(`This CSV has more than ${maximumRows} data rows. Split it into smaller files.`);
  }
  const headers = rows[0].map(normalizeHeader);
  const wanted = expected.map(({ header }) => normalizeHeader(header));
  if (
    headers.length !== wanted.length ||
    headers.some((header, index) =>
      header !== wanted[index] && !(collection === 'publications' && expected[index].key === 'type' && header === 'type'),
    )
  ) {
    throw new Error(`The columns must match the ${collection} template and stay in this order: ${expected.map(({ header }) => header).join(' · ')}.`);
  }
  if (rows.length === 1) throw new Error('The CSV has the template headers but no data rows.');

  const dataRows = rows.slice(1);
  const rawEntries = dataRows.map((cells, index) => {
    const recordNumber = index + 2;
    if (cells.length !== expected.length) {
      throw new Error(`Row ${recordNumber} has ${cells.length} columns; the template requires ${expected.length}.`);
    }
    const entry: Record<string, string | number | null> = {};
    for (const [columnIndex, column] of expected.entries()) {
      const value = cells[columnIndex].trim();
      if (column.key === 'year') {
        if (value && !/^\d{4}$/.test(value)) throw new Error(`Row ${recordNumber}: Year must be blank or a four-digit year.`);
        entry.year = value ? Number(value) : null;
      } else if (column.key === 'type' && collection === 'publications') {
        const normalized = value.toLocaleUpperCase().replaceAll('_', ' ').replaceAll('-', ' ').replaceAll(/\s+/g, ' ').trim();
        const type = publicationTypes[normalized] ?? publicationTypes[normalized.replaceAll(' ', '_')];
        if (value && !type) {
          throw new Error(`Row ${recordNumber}: Type must be Journal article, Conference paper, Book, Book chapter, or Research monograph.`);
        }
        entry.type = type ?? 'JOURNAL_ARTICLE';
      } else {
        entry[column.key] = value;
      }
    }
    return entry;
  });

  const result =
    collection === 'publications'
      ? academicContentSchema.shape.publications.safeParse(rawEntries)
      : academicContentSchema.shape.patents.safeParse(rawEntries);
  if (!result.success) {
    const issue = result.error.issues[0];
    const recordNumber = typeof issue.path[0] === 'number' ? issue.path[0] + 2 : 2;
    const key = typeof issue.path[1] === 'string' ? issue.path[1] : '';
    const column = expected.find(({ key: columnKey }) => columnKey === key);
    throw new Error(`Row ${recordNumber}${column ? `, ${column.header}` : ''}: ${issue.message}`);
  }

  return result.data as ImportedEntry[];
}

export default function AcademicCsvImport({
  collection,
  existing,
  limit,
  onImport,
}: {
  collection: ImportableCollection;
  existing: ImportedEntry[];
  limit: number;
  onImport: (rows: ImportedEntry[]) => void;
}) {
  const [preview, setPreview] = useState<{ fileName: string; entries: ImportedEntry[] } | null>(null);
  const [mode, setMode] = useState<ImportMode>('replace');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const label = collection === 'publications' ? 'publications' : 'patents';

  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal();
    else if (dialogRef.current?.open) dialogRef.current.close();
  }, [dialogOpen]);

  async function selectFile(file?: File) {
    setError('');
    setPreview(null);
    if (!file) return;
    if (!file.name.toLocaleLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setError('Choose a .csv file.');
      setDialogOpen(true);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('This CSV is larger than 5 MB. Split it into smaller files and import them one at a time.');
      setDialogOpen(true);
      return;
    }

    setReading(true);
    try {
      const csvRows = parseCsv(await file.text());
      if (!csvRows.length) throw new Error('The CSV is empty. Download the template and add your entries below its header row.');
      const entries = csvRowsToEntries(collection, csvRows);
      if (entries.length > limit) {
        throw new Error(`This CSV has more than the ${limit}-entry limit. Split it into smaller files.`);
      }
      setMode('replace');
      setPreview({ fileName: file.name, entries });
      setDialogOpen(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This CSV could not be read. Check the file and try again.');
      setDialogOpen(true);
    } finally {
      setReading(false);
    }
  }

  const effectiveMode: ImportMode = existing.length ? mode : 'add';
  const results = preview && {
    replace: mergeImport(existing, preview.entries, 'replace'),
    add: mergeImport(existing, preview.entries, 'add'),
  };
  const result = results?.[effectiveMode] ?? null;
  const overLimit = Boolean(result && result.rows.length > limit);
  const skippedText = (count: number) => `${count} duplicate${count === 1 ? '' : 's'} skipped`;
  const entries = (count: number) => `${count} ${count === 1 ? 'entry' : 'entries'}`;
  function optionHint(option: ImportMode, outcome: ReturnType<typeof mergeImport>, incoming: number) {
    if (option === 'replace') {
      const repeats = outcome.skipped ? ` Repeated titles in the file are skipped (${outcome.skipped}).` : '';
      return `Your profile will list exactly the ${entries(outcome.rows.length)} in this file.${repeats}`;
    }
    if (!outcome.added) {
      return incoming === 1
        ? 'This title is already listed, so nothing new would be added.'
        : `All ${incoming} titles are already listed, so nothing new would be added.`;
    }
    const known = outcome.skipped ? ` ${entries(outcome.skipped)} already listed will be skipped.` : '';
    return `${entries(outcome.added)} will be added, ${outcome.rows.length} in total.${known}`;
  }

  function importEntries() {
    if (!result || overLimit || !result.added) return;
    onImport(result.rows);
    dialogRef.current?.close();
  }

  return (
    <>
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="admin-secondary min-h-9 !px-3 !py-2 text-sm"
        onClick={() => downloadTemplate(collection)}
      >
        Download CSV template
      </button>
      <label className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg border border-[#8a9a5b] bg-white px-3 py-2 text-sm font-semibold text-[#4f5f1f] transition-colors hover:bg-[#f4f6ec] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#c28b28]">
        {reading ? 'Reading CSV…' : 'Import CSV'}
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label={`Import ${label} from CSV`}
          disabled={reading || dialogOpen}
          onChange={(event) => {
            void selectFile(event.currentTarget.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
      </label>
    </div>
    {dialogOpen && (
    <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onClose={() => {
          setDialogOpen(false);
          setPreview(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl border border-[#e4cbb1] bg-white p-0 text-stone-800 shadow-2xl backdrop:bg-stone-900/50"
      >
        <div className="relative p-5 sm:p-7">
          <button
            type="button"
            aria-label="Close dialog"
            className="absolute right-3 top-3 grid size-9 place-items-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c28b28] sm:right-4 sm:top-4"
            onClick={() => dialogRef.current?.close()}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <h3 id={dialogTitleId} className="font-display text-2xl text-ctiks-maroon">
            Import {label}
          </h3>
          {error ? (
            <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800">
              {error}
            </p>
          ) : preview && results && result ? (
            <>
              <p className="mt-1 text-sm text-stone-600">
                {existing.length
                  ? `Choose what happens to the ${existing.length} ${label} already on your profile.`
                  : 'Check the file, then import it.'}
              </p>
              <div className="mt-5 flex items-center gap-3 rounded-lg border border-[#eadcc4] bg-[#fbf6ee] p-3">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-9 shrink-0 rounded-md border border-[#eadcc4] bg-white p-1.5 text-ctiks-maroon" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" />
                </svg>
                <div className="min-w-0 flex-1">
                  <p className="break-all text-sm font-semibold">{preview.fileName}</p>
                  <p className="text-sm text-stone-600">
                    {preview.entries.length} {label} read · no errors
                  </p>
                </div>
                <label className="shrink-0 cursor-pointer text-sm font-semibold text-ctiks-maroon hover:underline focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#c28b28]">
                  Change file
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(event) => {
                      void selectFile(event.currentTarget.files?.[0]);
                      event.currentTarget.value = '';
                    }}
                  />
                </label>
              </div>
              {existing.length > 0 && (
                <fieldset className="mt-4 overflow-hidden rounded-lg border border-[#eadcc4]">
                  <legend className="sr-only">Import mode</legend>
                  {(['replace', 'add'] as const).map((option) => {
                    const outcome = results[option];
                    return (
                      <label
                        key={option}
                        className="flex cursor-pointer gap-3 border-[#eadcc4] px-4 py-3.5 [&+&]:border-t has-[:checked]:bg-[#fdf5f3] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[#c28b28]"
                      >
                        <input
                          type="radio"
                          name="import-mode"
                          className="mt-1 size-4 shrink-0 accent-[#8c1818]"
                          checked={mode === option}
                          onChange={() => setMode(option)}
                        />
                        <span>
                          <span className="block font-semibold">
                            {option === 'replace'
                              ? `Replace the current ${existing.length} ${label}`
                              : `Keep the current ${existing.length} and add new ones`}
                          </span>
                          <span className="mt-0.5 block text-sm leading-6 text-stone-600">
                            {optionHint(option, outcome, preview.entries.length)}
                          </span>
                          {outcome.rows.length > limit && (
                            <span className="block text-sm text-red-700">
                              That would make {outcome.rows.length}, over the {limit} limit.
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              )}
              {!existing.length && result.skipped > 0 && (
                <p className="mt-3 text-sm text-stone-600">{skippedText(result.skipped)}.</p>
              )}
              {overLimit && (
                <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800">
                  This would make {result.rows.length} {label}. The limit is {limit}. Choose Replace, or import a smaller file.
                </p>
              )}
              <div className="mt-4 overflow-hidden rounded-lg border border-[#eadcc4] text-sm">
                <p className="flex justify-between bg-[#fbf6ee] px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-stone-600">
                  <span>Preview</span>
                  <span>
                    First {Math.min(3, preview.entries.length)} of {preview.entries.length}
                  </span>
                </p>
                <ul>
                  {preview.entries.slice(0, 3).map((entry, index) => {
                    const kind =
                      'type' in entry
                        ? entry.type.charAt(0) + entry.type.slice(1).toLowerCase().replaceAll('_', ' ')
                        : entry.status;
                    return (
                      <li key={`${entry.title}-${index}`} className="flex items-center gap-3 border-t border-[#eadcc4] px-3.5 py-2.5">
                        <span className="min-w-0 flex-1 truncate">{entry.title}</span>
                        {kind && (
                          <span className="max-w-40 shrink-0 truncate rounded-full bg-[#f3eadb] px-2 py-0.5 text-xs text-stone-600">
                            {kind}
                          </span>
                        )}
                        <span className="w-10 shrink-0 text-right text-stone-600">{entry.year ?? ''}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-[#eadcc4] pt-5">
            <button type="button" className="admin-secondary" onClick={() => dialogRef.current?.close()}>
              {error ? 'Close' : 'Cancel'}
            </button>
            {result && !error && !overLimit && result.added > 0 && (
              <button type="button" className="admin-primary" onClick={importEntries}>
                {effectiveMode === 'replace' ? `Replace with ${result.added} ${label}` : `Add ${result.added} ${label}`}
              </button>
            )}
          </div>
        </div>
      </dialog>
    )}
    </>
  );
}
