import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PrismaClient } from '../../src/generated/prisma/client';
import type { FacultyEditorState } from '../../src/features/faculty/profile-schema';
import { hashPassword } from '../../src/server/auth/passwords';
import { facultyMediaStem } from '../../src/server/media-ownership';
import { BrowserSession, expectStatus } from './http-session';

// This profile once skipped the ownership rules, so it is the one to test.
const slug = 'vijayaraghavan-m-chariar';
const mediaUrl = (name: string) => `/api/local-media/${name}`;

export async function checkFacultyMedia(database: PrismaClient, origin: string, mediaDirectory: string) {
  const exists = (name: string) => access(join(mediaDirectory, name)).then(() => true, () => false);
  const legacy = 'patent-older-unmarked-file.pdf';
  const poster = 'activity-live-event-poster-0123456789abcdef.jpg';
  const research = 'research-live-area-0123456789abcdef.png';
  const sharedWithActivity = `${facultyMediaStem(slug, 'patent-shared')}.pdf`;
  const unused = `${facultyMediaStem(slug, 'patent-unused')}.pdf`;
  for (const name of [legacy, poster, research, sharedWithActivity, unused])
    await writeFile(join(mediaDirectory, name), 'fixture');

  const userId = randomUUID();
  const password = 'media-fixture-password';
  const email = `media-${userId.slice(0, 8)}@ctiks.local`;
  await database.user.create({
    data: {
      id: userId,
      name: 'Media Faculty',
      email,
      role: 'CORE_FACULTY',
      accounts: { create: { id: randomUUID(), password: await hashPassword(password) } },
      facultyProfile: {
        create: {
          slug,
          name: 'Media Faculty',
          category: 'CORE',
          department: 'CTIKS',
          interests: '',
          revisions: {
            create: {
              revisionNumber: 1,
              status: 'PUBLISHED',
              name: 'Media Faculty',
              publishedAt: new Date(),
              patents: { create: { title: 'Older patent', url: mediaUrl(legacy) } },
            },
          },
        },
      },
    },
  });
  const activity = await database.activity.create({
    data: {
      title: 'Live event',
      description: '',
      sections: ['NEWS'],
      imageUrl: mediaUrl(poster),
      supportingDocumentUrl: mediaUrl(sharedWithActivity),
    },
  });
  const area = await database.researchArea.create({
    data: { title: 'Live area', imageUrl: mediaUrl(research) },
  });

  try {
    // Twelve sign-ins exceed the ten-attempt limit unless successful ones are given back.
    let faculty = new BrowserSession(origin);
    for (let attempt = 1; attempt <= 12; attempt++) {
      faculty = new BrowserSession(origin);
      const response = await faculty.request('/api/auth/sign-in/email', {
        method: 'POST',
        body: { email, password },
      });
      assert.equal(response.status, 200, `successful sign-in ${attempt}`);
    }
    console.log('PASS successful sign-ins do not use up the account limit');

    const remove = (...names: string[]) =>
      faculty.request('/api/faculty/profile/media', { method: 'DELETE', body: { urls: names.map(mediaUrl) } });
    for (const name of [poster, research])
      await expectStatus(await remove(unused, name), 403, `faculty cannot delete ${name.split('-')[0]} media`);
    assert.ok(await exists(unused), 'a rejected request deletes nothing');
    for (const [name, deleted] of [[legacy, 0], [sharedWithActivity, 0], [unused, 1]] as const) {
      const response = await expectStatus(await remove(name), 200, `media cleanup returns ${deleted} deleted`);
      assert.equal((await response.json()).deleted, deleted);
      assert.equal(await exists(name), deleted === 0);
    }
    assert.ok((await exists(poster)) && (await exists(research)));

    let state: FacultyEditorState = (await (await faculty.request('/api/faculty/profile')).json()).faculty;
    const save = (imageUrl: string) =>
      faculty.request('/api/faculty/profile', {
        method: 'PUT',
        body: {
          action: 'save',
          profileVersion: state.profileVersion,
          draftVersion: state.draftVersion,
          content: { ...state.content, imageUrl },
        },
      });
    await expectStatus(await save(mediaUrl(poster)), 400, "faculty cannot use another owner's file");
    assert.equal(state.content.patents[0].url, mediaUrl(legacy));
    const saved = await expectStatus(await save(''), 200, 'profile with an older unmarked file still saves');
    state = (await saved.json()).faculty;
    assert.equal(state.content.patents[0].url, mediaUrl(legacy));
  } finally {
    await database.activity.delete({ where: { id: activity.id } });
    await database.researchArea.delete({ where: { id: area.id } });
    await database.facultyProfile.delete({ where: { slug } });
  }
}
