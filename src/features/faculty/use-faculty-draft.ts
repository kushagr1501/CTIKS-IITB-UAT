'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { academicContentSchema, type AcademicContent, type FacultyEditorState } from './profile-schema';

const AUTOSAVE_DELAY_MS = 1500;
const PUBLISH_NOTICE_DURATION_MS = 6000;
const MEDIA_CLEANUP_BATCH_SIZE = 100;

export type DraftAction = 'save' | 'publish' | 'discard';
export type DraftIssue = { path: PropertyKey[]; message: string };

/**
 * Content as it would be saved, so edits the server would tidy away (such as a trailing
 * space while typing) do not count as changes. Content that does not validate yet is
 * compared as typed.
 */
function savedForm(content: AcademicContent) {
  const parsed = academicContentSchema.safeParse(content);
  return JSON.stringify(parsed.success ? parsed.data : content);
}

// How a problem's place in the content reads to the faculty member.
const issueSections: Partial<Record<keyof AcademicContent, string>> = {
  customSections: 'Custom section',
  courses: 'Teaching',
  researchTags: 'Research areas',
  experience: 'Work experience',
  education: 'Education',
  publications: 'Publication',
  patents: 'Patent',
  students: 'Student',
};

/** Field keys such as publicEmail read as "public email". */
function words(key: PropertyKey) {
  return String(key)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
}

/** Where a problem is, such as "Custom section 2 → heading". */
function issuePlace([field, index, ...rest]: PropertyKey[]) {
  const section = issueSections[field as keyof AcademicContent];
  const head = section ?? words(field).replace(/^./, (first) => first.toUpperCase());
  const parts = typeof index === 'number' ? [`${head} ${index + 1}`, ...rest] : [head, index, ...rest];
  return parts
    .filter((part) => part !== undefined)
    .map((part, position) => (position === 0 ? String(part) : words(part)))
    .join(' → ');
}

function localMediaUrls(value: unknown): string[] {
  if (typeof value === 'string')
    return /^\/api\/local-media\/[a-z0-9][a-z0-9-]{0,79}\.(?:jpg|png|webp|pdf)$/i.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(localMediaUrls);
  if (value && typeof value === 'object') return Object.values(value).flatMap(localMediaUrls);
  return [];
}

/**
 * The faculty member's working copy of their profile: edits, automatic draft saves,
 * publishing and discarding. Every faculty editing page shares it, so they all save the
 * same way and keep the same protection against overwriting another tab's changes.
 */
export function useFacultyDraft(
  initialState: FacultyEditorState,
  {
    pendingInput = false,
    prepare = (content) => content,
    onInvalid,
    onSaved,
  }: {
    /** Typed input that is not part of the content yet: it counts as unsaved and pauses autosave. */
    pendingInput?: boolean;
    /** Adjusts the content just before it is checked and sent. */
    prepare?: (content: AcademicContent) => AcademicContent;
    onInvalid?: (issue: DraftIssue, automatic: boolean) => void;
    onSaved?: () => void;
  } = {},
) {
  const [state, setState] = useState(initialState);
  const [content, setContent] = useState(initialState.content);
  const [busy, setBusy] = useState(false);
  const [autosaving, setAutosaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [publishNotice, setPublishNotice] = useState('');
  const uploadedMedia = useRef(new Set<string>());
  const saving = useRef(false);
  const lastAutosaveAttempt = useRef('');
  const saveRef = useRef<(action: DraftAction, automatic?: boolean) => Promise<void>>(async () => {});
  const contentKey = useMemo(() => savedForm(content), [content]);
  const savedKey = useMemo(() => savedForm(state.content), [state.content]);
  const dirty = contentKey !== savedKey || pendingInput;

  useEffect(() => {
    if (!publishNotice) return;
    const timer = window.setTimeout(() => setPublishNotice(''), PUBLISH_NOTICE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [publishNotice]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function setField<K extends keyof AcademicContent>(key: K, value: AcademicContent[K]) {
    setContent((current) => ({ ...current, [key]: value }));
    // An edit may fix the problem shown; if not, the next save reports it again.
    setError('');
    setMessage('');
    setPublishNotice('');
  }
  function rememberUploadedMedia(url: string) {
    uploadedMedia.current.add(url);
  }

  async function save(action: DraftAction, automatic = false) {
    if (saving.current) return;
    if (
      action === 'discard' &&
      !window.confirm(
        'Discard the saved draft and any unsaved edits? Your published profile will stay as it is.',
      )
    )
      return;
    setError('');
    setMessage('');
    setPublishNotice('');
    const sent = content;
    const prepared = prepare(content);
    const parsed = academicContentSchema.safeParse(prepared);
    if (action !== 'discard' && !parsed.success) {
      const issue = parsed.error.issues[0];
      setError(`${issuePlace(issue.path)}: ${issue.message}`);
      onInvalid?.(issue, automatic);
      return;
    }
    saving.current = true;
    setBusy(true);
    setAutosaving(automatic);
    let cleanupFailed = false;
    try {
      const csrfResponse = await fetch('/api/auth/csrf', { cache: 'no-store' });
      if (!csrfResponse.ok) throw new Error('Your session could not be verified. Sign in again.');
      const csrf = await csrfResponse.json();
      const response = await fetch('/api/faculty/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf.token },
        body: JSON.stringify({
          action,
          profileVersion: state.profileVersion,
          draftVersion: state.draftVersion,
          content: action === 'discard' ? state.content : parsed.data,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        const diagnostic =
          process.env.NODE_ENV === 'development' && typeof result.diagnostic === 'string'
            ? ` (${result.diagnostic})`
            : '';
        throw new Error(
          `${result.error || 'The profile could not be saved. Please try again.'}${diagnostic}`,
        );
      }
      const next = result.faculty as FacultyEditorState;
      const retainedMedia = new Set(localMediaUrls(next.content));
      const obsoleteMedia = [...new Set([...localMediaUrls(state.content), ...uploadedMedia.current])].filter(
        (url) => !retainedMedia.has(url),
      );
      for (let index = 0; index < obsoleteMedia.length; index += MEDIA_CLEANUP_BATCH_SIZE) {
        try {
          const cleanupResponse = await fetch('/api/faculty/profile/media', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf.token },
            body: JSON.stringify({ urls: obsoleteMedia.slice(index, index + MEDIA_CLEANUP_BATCH_SIZE) }),
          });
          if (!cleanupResponse.ok) cleanupFailed = true;
        } catch {
          cleanupFailed = true;
        }
      }
      for (const url of retainedMedia) uploadedMedia.current.delete(url);
      if (!cleanupFailed) for (const url of obsoleteMedia) uploadedMedia.current.delete(url);
      setState(next);
      // Typing carries on during an automatic save, so keep the editor's text as typed
      // (spaces and new lines included) unless the draft was discarded.
      if (action === 'discard') setContent(next.content);
      else setContent((current) => (current === sent ? prepared : current));
      onSaved?.();
      const successMessage =
        action === 'save'
          ? automatic
            ? 'Draft saved automatically. Your public profile has not changed.'
            : 'Draft saved. Your public profile has not changed.'
          : action === 'discard'
            ? 'Draft discarded. The current profile is loaded.'
            : next.identity.visible
              ? 'Published. Your changes are live on the website.'
              : 'Content updated. This profile remains hidden until the administrator makes it visible.';
      setMessage(action === 'publish' ? '' : successMessage);
      if (action === 'publish') setPublishNotice(successMessage);
      if (cleanupFailed) setMessage('Some unused local files could not be cleaned up.');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The profile could not be saved. Your edits are still here.',
      );
    } finally {
      saving.current = false;
      setBusy(false);
      setAutosaving(false);
    }
  }
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    if (!dirty || busy || pendingInput || lastAutosaveAttempt.current === contentKey) return;
    const timer = window.setTimeout(() => {
      lastAutosaveAttempt.current = contentKey;
      void saveRef.current('save', true);
    }, AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [busy, contentKey, dirty, pendingInput]);

  return {
    state,
    content,
    setField,
    dirty,
    busy,
    /** True while a save the faculty member asked for runs; automatic saves leave the form usable. */
    locked: busy && !autosaving,
    autosaving,
    error,
    message,
    publishNotice,
    dismissPublishNotice: () => setPublishNotice(''),
    save,
    rememberUploadedMedia,
  };
}
