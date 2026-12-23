import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitTextLinks } from '../src/features/people/text-links';

test('plain text stays one part', () => {
  assert.deepEqual(splitTextLinks('No links here.'), [{ text: 'No links here.' }]);
});

test('links become clickable parts and the text around them is kept', () => {
  assert.deepEqual(splitTextLinks('Talk: https://example.com/talk, slides at www.iitb.ac.in.\nThanks'), [
    { text: 'Talk: ' },
    { text: 'https://example.com/talk', href: 'https://example.com/talk' },
    { text: ', slides at ' },
    { text: 'www.iitb.ac.in', href: 'https://www.iitb.ac.in/' },
    { text: '.\nThanks' },
  ]);
});

test('brackets: keeps balanced ones in the link, drops a closing one around it', () => {
  assert.deepEqual(splitTextLinks('(see https://en.wikipedia.org/wiki/Sushruta_(physician))'), [
    { text: '(see ' },
    {
      text: 'https://en.wikipedia.org/wiki/Sushruta_(physician)',
      href: 'https://en.wikipedia.org/wiki/Sushruta_(physician)',
    },
    { text: ')' },
  ]);
});

test('keeps http links but ignores unsafe or broken ones', () => {
  assert.equal(splitTextLinks('http://old.example.org/page')[0].href, 'http://old.example.org/page');
  for (const text of [
    'https://user:pass@example.com',
    'https://localhost/x',
    'javascript:alert(1)',
    'https://',
  ]) {
    assert.ok(
      splitTextLinks(text).every((part) => !part.href),
      text,
    );
    assert.equal(
      splitTextLinks(text)
        .map((part) => part.text)
        .join(''),
      text,
    );
  }
});
