import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entryKey, mergeImport } from '../src/features/faculty/import-merge';
import { doiHref, splitOwnerName } from '../src/features/people/publication-format';

const entry = (title: string, year: number | null = 2020) => ({ title, year });
const owned = (authors: string, owner: string) =>
  splitOwnerName(authors, owner)
    .filter((part) => part.owner)
    .map((part) => part.text);

test('entry keys ignore case, spacing and punctuation but not the year', () => {
  assert.equal(entryKey(entry('Solar  Cooking: A Review.')), entryKey(entry('solar cooking a review')));
  assert.notEqual(entryKey(entry('Solar cooking', 2020)), entryKey(entry('Solar cooking', 2021)));
  assert.notEqual(entryKey(entry('Solar cooking', null)), entryKey(entry('Solar cooking', 2020)));
  assert.equal(entryKey(entry('Gaṇita-Yukti-Bhāṣā')), entryKey(entry('gaṇita yukti bhāṣā')));
});

test('re-importing the same file with replace does not grow the list', () => {
  const file = Array.from({ length: 78 }, (_, index) => entry(`Paper ${index}`));
  let rows = mergeImport([], file, 'replace').rows;
  for (let upload = 0; upload < 3; upload += 1) rows = mergeImport(rows, file, 'replace').rows;
  assert.equal(rows.length, 78);
});

test('replace swaps in the corrected file', () => {
  const result = mergeImport([entry('Old typo'), entry('Kept')], [entry('Fixed'), entry('Kept')], 'replace');
  assert.deepEqual(
    result.rows.map((row) => row.title),
    ['Fixed', 'Kept'],
  );
  assert.deepEqual([result.added, result.skipped], [2, 0]);
});

test('add keeps existing entries, puts new ones first and skips duplicates', () => {
  const existing = [entry('First'), entry('Second')];
  const result = mergeImport(
    existing,
    [entry('second'), entry('Third'), entry('Fourth'), entry('Third ')],
    'add',
  );
  assert.deepEqual(
    result.rows.map((row) => row.title),
    ['Third', 'Fourth', 'First', 'Second'],
  );
  assert.deepEqual([result.added, result.skipped], [2, 2]);
  assert.equal(result.rows[2], existing[0], 'existing rows keep their edits');
});

test('add with nothing new adds nothing', () => {
  const existing = [entry('Only')];
  assert.deepEqual(mergeImport(existing, [entry('ONLY')], 'add'), { rows: existing, added: 0, skipped: 1 });
});

test('replace drops duplicate rows inside the file', () => {
  assert.equal(mergeImport([], [entry('Same'), entry('Same')], 'replace').rows.length, 1);
});

test('the profile owner is found in common author formats', () => {
  assert.deepEqual(owned('Kumar, A., Karn, A., McGregor, C., Singh, V. P.', 'Prof. Ashish Karn'), [
    'Karn, A.',
  ]);
  assert.deepEqual(owned('Kumar, A., Karn, A. K., Singh, V.', 'Ashish Karn'), ['Karn, A. K.']);
  assert.deepEqual(owned('K. V. Sarma; K. Ramasubramanian; M. D. Srinivas', 'Prof. K. Ramasubramanian'), [
    'K. Ramasubramanian',
  ]);
  assert.deepEqual(owned('Ashish Karn and Priya Rao', 'Ashish Karn'), ['Ashish Karn']);
  assert.deepEqual(owned('Karn, A. and Karn, B.', 'Ashish Karn'), ['Karn, A.', 'Karn, B.']);
});

test('owner matching does not bold other names or partial words', () => {
  assert.deepEqual(owned('Karnik, S., Rao, A.', 'Ashish Karn'), []);
  assert.deepEqual(owned('Rao, A.', 'Ashish Karn'), []);
  assert.deepEqual(owned('Ng, A., Rao, B.', 'Andrew Ng'), [], 'surnames under three letters are left alone');
  assert.deepEqual(
    owned('Rao, A., (Name)*, Karn.*', 'Dr. (Karn)*'),
    ['Karn'],
    'punctuation in names is ignored',
  );
  assert.deepEqual(
    owned("O'Brien-Smith, K.", "Kate O'Brien-Smith"),
    [],
    'non-letter surnames never break matching',
  );
});

test('author text is preserved exactly around the owner', () => {
  const authors = 'Kumar, A., Karn, A., & Singh, V. P.';
  assert.equal(
    splitOwnerName(authors, 'Ashish Karn')
      .map((part) => part.text)
      .join(''),
    authors,
  );
  assert.equal(splitOwnerName('Karn, A.', 'Ashish Karn').length, 1);
});

test('DOI links accept bare DOIs, doi: prefixes and doi.org URLs', () => {
  const expected = 'https://doi.org/10.1016%2Fj.rser.2027.1';
  assert.equal(doiHref('10.1016/j.rser.2027.1'), expected);
  assert.equal(doiHref(' doi: 10.1016/j.rser.2027.1 '), expected);
  assert.equal(doiHref('https://doi.org/10.1016/j.rser.2027.1'), expected);
  assert.equal(doiHref('http://dx.doi.org/10.1016/j.rser.2027.1'), expected);
  assert.equal(doiHref('https://doi.org/'), '');
  assert.equal(doiHref('10.1/"><script>'), 'https://doi.org/10.1%2F%22%3E%3Cscript%3E');
});
