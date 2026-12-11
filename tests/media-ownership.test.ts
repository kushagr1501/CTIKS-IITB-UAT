import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  facultyMediaStem,
  isOwnedMediaUrl,
  profilePictureStem,
  studentPhotoStem,
} from '../src/server/media-ownership';

const url = (name: string) => `/api/local-media/${name}`;
const slugs = ['vijayaraghavan-m-chariar', 'nagendra-pavana'];

test('each faculty profile owns the names generated for its own uploads', () => {
  for (const slug of slugs) {
    const other = slugs.find((item) => item !== slug)!;
    for (const name of [
      `${profilePictureStem(slug)}.jpg`,
      `${profilePictureStem(slug)}-2.png`,
      `${studentPhotoStem(slug, 'student-Asha Rao-photo')}.webp`,
      `${facultyMediaStem(slug, 'patent-Water filter')}.pdf`,
    ]) {
      assert.equal(isOwnedMediaUrl(slug, url(name)), true, name);
      assert.equal(isOwnedMediaUrl(other, url(name)), false, name);
    }
  }
});

test('no faculty profile owns activity, research, or older unmarked files', () => {
  for (const slug of slugs)
    for (const name of [
      'activity-sample-event-poster-0123456789abcdef.jpg',
      'activity-sample-event-document-0123456789abcdef.pdf',
      'research-sample-area-0123456789abcdef.png',
      'patent-health-monitoring-system.pdf',
    ])
      assert.equal(isOwnedMediaUrl(slug, url(name)), false, `${slug}: ${name}`);
});
