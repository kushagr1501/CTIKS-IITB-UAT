'use client';

import { useState } from 'react';
import FacultyEditorActions from './FacultyEditorActions';
import { createFacultyTextField } from './faculty-text-field';
import FacultyPortrait from '@/features/people/components/FacultyPortrait';
import profileStyles from '@/features/people/components/FacultyProfile.module.css';
import AcademicEntries from './AcademicEntries';
import ProfileSectionList, { customSectionAnchor, customSectionToggleId } from './ProfileSectionList';
import SectionToggle from './SectionToggle';
import LocalMediaUpload from './LocalMediaUpload';
import { collections } from './entry-fields';
import styles from './FacultyProfileEditor.module.css';
import { academicContentSchema, type AcademicContent, type FacultyEditorState } from './profile-schema';
import { pageLayout, profileSections, type ProfileSectionId } from './profile-sections';
import { useRowKeys } from './use-row-keys';
import { useFacultyDraft } from './use-faculty-draft';

// The section each saved field is edited in, so a problem with it can open that section.
const fieldSections: Partial<Record<keyof AcademicContent, ProfileSectionId[]>> = {
  education: ['education'],
  courses: ['teaching'],
  interests: ['research'],
  researchTags: ['research'],
  researchOverview: ['research'],
  experience: ['experience'],
  publications: ['publications'],
  patents: ['patents'],
  students: ['graduated-students', 'current-students'],
  publicEmail: ['contact'],
  publicPhone: ['contact'],
  officeAddress: ['contact'],
  websiteUrl: ['contact'],
};

// Where each standard section is edited on this page.
const sectionAnchors: Record<ProfileSectionId, string> = {
  education: 'editor-education',
  teaching: 'editor-courses',
  research: 'editor-researchTags',
  experience: 'editor-experience',
  publications: 'editor-publications',
  patents: 'editor-patents',
  'graduated-students': 'editor-graduated-students',
  'current-students': 'editor-current-students',
  contact: 'editor-office-contact',
};
const sectionLabels = Object.fromEntries(profileSections.map(({ id, label }) => [id, label])) as Record<
  ProfileSectionId,
  string
>;

export default function FacultyProfileEditor({ initialState }: { initialState: FacultyEditorState }) {
  const allowLocalUploads = true;
  const [areaInput, setAreaInput] = useState('');
  const [areaError, setAreaError] = useState('');
  const pendingArea = areaInput.trim();
  // Sections start closed so the page reads as a short list; tapping a heading opens it.
  const [expanded, setExpanded] = useState<string[]>([]);
  const isExpanded = (id: string) => expanded.includes(id);
  function setSectionExpanded(id: string, open: boolean) {
    setExpanded((current) =>
      open ? (current.includes(id) ? current : [...current, id]) : current.filter((other) => other !== id),
    );
  }
  const {
    state,
    content,
    setField,
    dirty,
    busy,
    locked,
    autosaving,
    error,
    message,
    publishNotice,
    dismissPublishNotice,
    save,
    rememberUploadedMedia,
  } = useFacultyDraft(initialState, {
    pendingInput: Boolean(pendingArea),
    // A research area still in the input box is saved along with the rest.
    prepare: (current) =>
      pendingArea ? { ...current, researchTags: [...current.researchTags, pendingArea] } : current,
    onInvalid(issue, automatic) {
      const [field, index] = issue.path;
      if (field === 'researchTags') setAreaError(issue.message);
      let sections = fieldSections[field as keyof AcademicContent] ?? [];
      if (field === 'students' && typeof index === 'number')
        sections = [
          content.students[index]?.status === 'GRADUATED' ? 'graduated-students' : 'current-students',
        ];
      for (const id of sections) setSectionExpanded(id, true);
      if (automatic) return;
      const target =
        field === 'customSections'
          ? document.querySelector(`[data-custom-section="${String(index)}"]`)
          : document.getElementById(sections[0] ? sectionAnchors[sections[0]] : `editor-${String(field)}`);
      target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
    onSaved() {
      setAreaInput('');
      setAreaError('');
    },
  });
  const customKeys = useRowKeys(content.customSections);
  function addResearchArea() {
    if (!pendingArea) return;
    const result = academicContentSchema.shape.researchTags.safeParse([...content.researchTags, pendingArea]);
    if (!result.success) {
      setAreaError(result.error.issues[0].message);
      return;
    }
    setField('researchTags', result.data);
    setAreaInput('');
    setAreaError('');
  }
  const textField = createFacultyTextField(content, setField);
  const entries = (id: ProfileSectionId) => ({
    expanded: isExpanded(id),
    onExpandedChange: (open: boolean) => setSectionExpanded(id, open),
  });
  function renderSection(id: ProfileSectionId) {
    switch (id) {
      case 'education':
        return (
          <div className={styles.collectionWrap}>
            <AcademicEntries
              name="education"
              rows={content.education}
              {...collections.education}
              {...entries(id)}
              onChange={(rows) => setField('education', rows)}
            />
          </div>
        );
      case 'teaching':
        return (
          <div className={styles.collectionWrap}>
            <AcademicEntries
              name="courses"
              rows={content.courses}
              {...collections.courses}
              {...entries(id)}
              onChange={(rows) => setField('courses', rows)}
            />
          </div>
        );
      case 'research':
        return (
          <div className={styles.collectionWrap}>
            <section id="editor-researchTags" className="admin-panel scroll-mt-6">
              <div>
                <h2 className="font-display text-2xl text-ctiks-maroon">
                  <SectionToggle
                    expanded={isExpanded(id)}
                    controls="editor-research-body"
                    onToggle={(open) => setSectionExpanded(id, open)}
                  >
                    Research areas
                  </SectionToggle>
                </h2>
              </div>
              <div
                id="editor-research-body"
                hidden={!isExpanded('research')}
                // The grid display would otherwise override the hidden attribute.
                className={`mt-5 gap-5 ${isExpanded('research') ? 'grid' : '!hidden'}`}
              >
                {textField('interests', 'Short description on faculty card', 1500, 2)}
                <div>
                  <label htmlFor="research-area-input" className={`${styles.field} mb-2`}>
                    Add a research area
                  </label>
                  <div className="flex items-start gap-2 sm:gap-3">
                    <input
                      id="research-area-input"
                      className={`${styles.control} min-w-0 flex-1`}
                      placeholder="e.g. Indian astronomy"
                      value={areaInput}
                      maxLength={100}
                      disabled={content.researchTags.length >= 30}
                      aria-invalid={Boolean(areaError)}
                      aria-describedby={`research-area-help${areaError ? ' research-area-error' : ''}`}
                      onChange={(event) => {
                        setAreaInput(event.target.value);
                        setAreaError('');
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          addResearchArea();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="admin-primary shrink-0 !py-2.5"
                      disabled={!areaInput.trim() || content.researchTags.length >= 30}
                      onClick={addResearchArea}
                    >
                      Add
                    </button>
                  </div>
                  <p id="research-area-help" className="mt-2 text-sm text-stone-600">
                    {content.researchTags.length}/30 areas · Up to 100 characters each. Press Enter or Add.
                  </p>
                  {areaError && (
                    <p id="research-area-error" role="alert" className="mt-2 text-sm text-red-700">
                      {areaError}
                    </p>
                  )}
                  {content.researchTags.length > 0 && (
                    <ul className={`${profileStyles.tags} mt-4`} aria-label="Selected research areas">
                      {content.researchTags.map((area, index) => (
                        <li key={`${area}-${index}`}>
                          <span>{area}</span>
                          <button
                            type="button"
                            aria-label={`Remove research area ${area}`}
                            className="ml-2 text-lg text-ctiks-maroon hover:text-ctiks-red"
                            onClick={() => {
                              setField(
                                'researchTags',
                                content.researchTags.filter((_, position) => position !== index),
                              );
                              setAreaError('');
                            }}
                          >
                            <span aria-hidden="true">×</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {textField('researchOverview', 'Research overview', 8000, 5)}
              </div>
            </section>
          </div>
        );
      case 'experience':
        return (
          <div className={styles.collectionWrap}>
            <AcademicEntries
              name="experience"
              rows={content.experience}
              {...collections.experience}
              {...entries(id)}
              onChange={(rows) => setField('experience', rows)}
            />
          </div>
        );
      case 'publications':
        return (
          <div className={styles.collectionWrap}>
            <AcademicEntries
              name="publications"
              rows={content.publications}
              {...collections.publications}
              {...entries(id)}
              allowLocalUploads={allowLocalUploads}
              onLocalMediaUploaded={rememberUploadedMedia}
              onChange={(rows) => setField('publications', rows)}
            />
          </div>
        );
      case 'patents':
        return (
          <div className={styles.collectionWrap}>
            <AcademicEntries
              name="patents"
              rows={content.patents}
              {...collections.patents}
              {...entries(id)}
              allowLocalUploads={allowLocalUploads}
              onLocalMediaUploaded={rememberUploadedMedia}
              onChange={(rows) => setField('patents', rows)}
            />
          </div>
        );
      case 'graduated-students':
      case 'current-students': {
        const status = id === 'graduated-students' ? ('GRADUATED' as const) : ('CURRENT' as const);
        return (
          <div className={styles.collectionWrap}>
            <AcademicEntries
              name="students"
              {...collections.students}
              {...entries(id)}
              allowLocalUploads={allowLocalUploads}
              onLocalMediaUploaded={rememberUploadedMedia}
              sectionId={`editor-${id}`}
              label={status === 'GRADUATED' ? 'Graduated students' : 'Current students'}
              rows={content.students.filter((student) => student.status === status)}
              create={() => ({ ...collections.students.create(), status })}
              onChange={(updatedRows) =>
                setField('students', [
                  ...content.students.filter((student) => student.status !== status),
                  ...updatedRows.map((row) =>
                    row.status === 'CURRENT' ? { ...row, graduationYear: null } : row,
                  ),
                ])
              }
            />
          </div>
        );
      }
      case 'contact':
        return (
          <div className={styles.collectionWrap}>
            <section id="editor-office-contact" className="admin-panel scroll-mt-6">
              <div>
                <h2 className="font-display text-2xl text-ctiks-maroon">
                  <SectionToggle
                    expanded={isExpanded(id)}
                    controls="editor-office-contact-fields"
                    onToggle={(open) => setSectionExpanded(id, open)}
                  >
                    Office &amp; contact
                  </SectionToggle>
                </h2>
              </div>
              <div
                id="editor-office-contact-fields"
                hidden={!isExpanded(id)}
                className={`mt-5 gap-4 sm:grid-cols-2 ${isExpanded(id) ? 'grid' : '!hidden'}`}
              >
                {textField('publicEmail', 'Public email', 254, undefined, 'email')}
                {textField('publicPhone', 'Public phone', 100, undefined, 'tel')}
                {textField('websiteUrl', 'Personal website (HTTPS)', 2048, undefined, 'url')}
                {textField('officeAddress', 'Office address', 2000, 3)}
              </div>
            </section>
          </div>
        );
    }
  }
  return (
    <div className={styles.canvas}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save('publish');
        }}
      >
        <FacultyEditorActions
          identity={state.identity}
          hasDraft={state.hasDraft}
          autosaving={autosaving}
          dirty={dirty}
          pendingNote={pendingArea ? 'Add your research area to include it in the saved draft.' : undefined}
          busy={busy}
          error={error}
          message={message}
          publishNotice={publishNotice}
          onDismissPublishNotice={dismissPublishNotice}
          onSave={save}
        />
        <fieldset disabled={locked} className={`${profileStyles.page} ${styles.page} min-w-0 border-0 p-0`}>
          <div className={profileStyles.content}>
            <div className={`${profileStyles.shell} ${styles.editorShell}`}>
              <section className={styles.profileHeader} aria-label="Edit your profile introduction">
                <div className={styles.profileAside}>
                  <div className={`${styles.portrait} ${!content.imageUrl ? styles.emptyPortrait : ''}`}>
                    <FacultyPortrait name={content.name} image={content.imageUrl || undefined} />
                    <LocalMediaUpload
                      accept="image/jpeg,image/png,image/webp"
                      storageName={`${content.name}-profile-picture`}
                      value={content.imageUrl}
                      onUploaded={(url) => {
                        rememberUploadedMedia(url);
                        setField('imageUrl', url);
                      }}
                      variant="profile-picture"
                    />
                  </div>
                  <div className={styles.photoField}>
                    {textField('imageUrl', 'Photograph URL (HTTPS or /assets/)', 2048, undefined, 'url')}
                  </div>
                </div>
                <div className={styles.profileIntro}>
                  <div className={styles.profileIdentity}>
                    {textField('name', 'Name shown on your page', 160, undefined, 'text', 'profileName')}
                    {textField(
                      'designation',
                      'Role / designation',
                      160,
                      undefined,
                      'text',
                      'profileDesignation',
                    )}
                    {textField(
                      'department',
                      'Department / affiliation',
                      300,
                      undefined,
                      'text',
                      'profileDepartment',
                    )}
                  </div>
                  <div className={styles.profileBiography}>
                    {textField('biography', 'About you', 8000, 6, 'text', 'profileBio')}
                  </div>
                </div>
              </section>
              <nav
                aria-label="Profile sections"
                className={`${profileStyles.navigation} ${styles.sectionNav}`}
              >
                <ul>
                  {pageLayout(content.customSections).map((item) => {
                    const link =
                      item.kind === 'standard'
                        ? { id: item.id, anchor: sectionAnchors[item.id], label: sectionLabels[item.id] }
                        : {
                            id: customSectionToggleId(customKeys.keys[item.index]),
                            anchor: customSectionAnchor(customKeys.keys[item.index]),
                            label: content.customSections[item.index].heading.trim() || 'Untitled section',
                          };
                    return (
                      <li key={link.id}>
                        <a
                          href={`#${link.anchor}`}
                          title={link.label}
                          onClick={() => setSectionExpanded(link.id, true)}
                        >
                          <span className={profileStyles.navigationLabel}>{link.label}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <ProfileSectionList
                content={content}
                rowKeys={customKeys}
                onChange={(sections) => setField('customSections', sections)}
                renderStandard={renderSection}
                isExpanded={isExpanded}
                onExpandedChange={setSectionExpanded}
              />
            </div>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
