'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ASSETS } from '@/config/assets';
import styles from './FacultyProfile.module.css';

// Long biographies are cut to a few lines so the profile header stays balanced;
// the full text opens in a dialog.
export default function Biography({ name, role, text }: { name: string; role: string; text: string }) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const element = textRef.current;
    if (!element) return;
    const measure = () => setClipped(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div className={styles.biography}>
      <p ref={textRef} className={`${styles.prose} ${styles.clamped}`}>
        {text}
      </p>
      {clipped && (
        <button type="button" className={styles.readMore} onClick={() => dialogRef.current?.showModal()}>
          Read more
        </button>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className={styles.bioDialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <button
          type="button"
          className={styles.bioClose}
          aria-label="Close biography"
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
        <div className={styles.bioHeading}>
          <img src={ASSETS.ctiksLogo} alt="" width="58" height="58" />
          <div>
            <h2 id={titleId}>{name}</h2>
            <p>{role}</p>
          </div>
        </div>
        <p className={styles.prose}>{text}</p>
      </dialog>
    </div>
  );
}
