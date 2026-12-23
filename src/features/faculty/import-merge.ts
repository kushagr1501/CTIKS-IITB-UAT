export type ImportMode = 'replace' | 'add';
type Importable = { title: string; year: number | null };

// Same title and year count as the same entry, ignoring case, spacing and punctuation.
export function entryKey({ title, year }: Importable) {
  const words =
    title
      .normalize('NFKC')
      .toLocaleLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return `${words.join(' ')}|${year ?? ''}`;
}

export function mergeImport<T extends Importable>(existing: T[], incoming: T[], mode: ImportMode) {
  const seen = new Set(mode === 'add' ? existing.map(entryKey) : []);
  const added = incoming.filter((entry) => {
    const key = entryKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    // Imported additions go first, like entries added one at a time.
    rows: mode === 'add' ? [...added, ...existing] : added,
    added: added.length,
    skipped: incoming.length - added.length,
  };
}
