import Link from 'next/link';
import type { FacultyEditorState } from './profile-schema';
import profileStyles from '@/features/people/components/FacultyProfile.module.css';
import styles from './FacultyProfileEditor.module.css';

type Props = {
  identity: FacultyEditorState['identity'];
  hasDraft: boolean;
  autosaving: boolean;
  dirty: boolean;
  /** Shown while typed input still has to be added before it can be saved. */
  pendingNote?: string;
  busy: boolean;
  error: string;
  message: string;
  publishNotice: string;
  onDismissPublishNotice: () => void;
  onSave: (action: 'save' | 'discard') => Promise<void>;
};

/** One headline and one line of detail for where the profile's edits stand. */
function editorStatus({
  autosaving,
  dirty,
  pendingNote,
  hasDraft,
}: Pick<Props, 'autosaving' | 'dirty' | 'pendingNote' | 'hasDraft'>): {
  title: string;
  detail: string;
} {
  if (autosaving) return { title: 'Saving draft…', detail: 'Your public profile has not changed.' };
  if (dirty)
    return {
      title: 'Unsaved changes',
      detail: pendingNote ?? 'Your draft saves automatically in a moment.',
    };
  if (hasDraft)
    return {
      title: 'Draft',
      detail: 'Not published yet. Your public profile has not changed.',
    };
  return { title: 'Live profile', detail: 'This is what your public page shows.' };
}

export default function FacultyEditorActions({
  identity,
  hasDraft,
  autosaving,
  dirty,
  pendingNote,
  busy,
  error,
  message,
  publishNotice,
  onDismissPublishNotice,
  onSave,
}: Props) {
  const status = editorStatus({ autosaving, dirty, pendingNote, hasDraft });
  return (
    <>
      <div className={styles.actionRail}>
        {!identity.visible && (
          <p className={styles.visibilityNotice}>
            Your profile is hidden from the website. Ask an administrator to make it visible.
          </p>
        )}
        <div className={`${profileStyles.shell} ${styles.editorShell} ${styles.actionInner}`}>
          <div className={styles.actionMeta}>
            <p aria-live="polite" className={styles.status}>
              {status.title}
            </p>
            {error ? (
              <p role="alert" className={`${styles.statusDetail} ${styles.statusError}`}>
                {error}
              </p>
            ) : message ? (
              <p role="status" className={styles.statusDetail}>
                {message}
              </p>
            ) : (
              <p className={`${styles.statusDetail} ${styles.statusHint}`}>{status.detail}</p>
            )}
          </div>
          <div className={styles.actionButtons}>
            {hasDraft && (
              <button
                type="button"
                className={styles.minorAction}
                disabled={busy}
                onClick={() => void onSave('discard')}
              >
                Discard draft
              </button>
            )}
            {error && (
              <button
                type="button"
                className={styles.minorAction}
                disabled={busy}
                onClick={() => {
                  if (!dirty || window.confirm('Reload and lose unsaved edits?')) window.location.reload();
                }}
              >
                Reload saved profile
              </button>
            )}
            {identity.visible && (
              <Link href={`/people/${identity.slug}`} target="_blank" className={styles.viewButton}>
                View public profile <span aria-hidden="true">↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </Link>
            )}
            <button
              type="button"
              className={styles.saveButton}
              disabled={busy}
              onClick={() => void onSave('save')}
            >
              {autosaving ? 'Saving…' : 'Save draft'}
            </button>
            <button type="submit" className={styles.publishButton} disabled={busy}>
              {busy && !autosaving ? 'Publishing…' : 'Submit & publish'}
            </button>
          </div>
        </div>
      </div>
      {publishNotice && (
        <div className={styles.publishNotice} role="status" aria-live="polite">
          <span className={styles.publishNoticeIcon} aria-hidden="true">
            ✓
          </span>
          <p>{publishNotice}</p>
          <button
            type="button"
            className={styles.publishNoticeDismiss}
            aria-label="Dismiss confirmation"
            onClick={onDismissPublishNotice}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
