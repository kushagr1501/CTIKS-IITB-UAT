import { splitTextLinks } from '../text-links';
import styles from './FacultyProfile.module.css';

/** The body of a custom section, as the public profile shows it. The editor's preview uses it too. */
export default function CustomSectionContent({
  subheading,
  description,
}: {
  subheading: string;
  description: string;
}) {
  return (
    <>
      {subheading && <p className={styles.customSubheading}>{subheading}</p>}
      {description && (
        <p className={`${styles.prose} ${styles.customDescription}`}>
          {splitTextLinks(description).map((part, index) =>
            part.href ? (
              <a key={index} href={part.href} target="_blank" rel="noopener noreferrer nofollow">
                {part.text}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              part.text
            ),
          )}
        </p>
      )}
    </>
  );
}
