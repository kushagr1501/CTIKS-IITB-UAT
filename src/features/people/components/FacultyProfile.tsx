import Link from 'next/link';
import type { ReactNode } from 'react';
import type { PublicationTypeCounts, getPublicCoreFacultyProfile } from '@/server/faculty/public';
import { doiHref, splitOwnerName } from '../publication-format';
import Biography from './Biography';
import CustomSectionContent from './CustomSectionContent';
import FacultyPortrait from './FacultyPortrait';
import styles from './FacultyProfile.module.css';
import {
  STUDENT_LINK_LABELS,
  readStudentSocialLinks,
  studentPhotoSchema,
} from '@/features/faculty/student-schema';
import studentStyles from './StudentCard.module.css';
import { pageLayout } from '@/features/faculty/profile-sections';

type Profile = NonNullable<Awaited<ReturnType<typeof getPublicCoreFacultyProfile>>>;
type Student = Profile['revisions'][number]['students'][number];
type Publication = Profile['revisions'][number]['publications'][number];
type Patent = Profile['revisions'][number]['patents'][number];
type CollectionTotals = {
  publications: number;
  patents: number;
  graduated: number;
  current: number;
  publicationTypes: PublicationTypeCounts;
};

export const publicationTypes = {
  JOURNAL_ARTICLE: 'Journal articles',
  CONFERENCE_PAPER: 'Conference papers',
  BOOK: 'Books',
  BOOK_CHAPTER: 'Book chapters',
  RESEARCH_MONOGRAPH: 'Research monographs',
} as const;

function safeLink(value: string) {
  if (
    process.env.NODE_ENV === 'development' &&
    /^\/api\/local-media\/(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:\.(?:jpg|png|webp|pdf))?|[a-z0-9][a-z0-9-]{0,79}\.(?:jpg|png|webp|pdf))$/i.test(
      value,
    )
  ) {
    return value;
  }
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function ExternalLink({ url, children }: { url: string; children: ReactNode }) {
  const href = safeLink(url);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  ) : null;
}

function isPdfLink(value: string) {
  try {
    const pathname = new URL(value, 'https://ctiks.local').pathname.toLowerCase();
    return (
      pathname.endsWith('.pdf') ||
      /^\/api\/local-media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        pathname,
      )
    );
  } catch {
    return false;
  }
}

function PdfAction({ href, title }: { href: string; title: string }) {
  return (
    <a
      className={styles.pdfAction}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open PDF for ${title}`}
      title="Open PDF"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6.75 3.75h7.5l4.5 4.5v12h-12zM14.25 3.75v4.5h4.5M9 14.25h6M9 17.25h6"
        />
      </svg>
      <span>PDF</span>
    </a>
  );
}

function AcademicEntry({
  title,
  detail,
  period,
  action,
  children,
}: {
  title: string;
  detail?: string;
  period?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className={styles.entry}>
      <div className={`${styles.entryHeading} ${action ? styles.entryHeadingWithAction : ''}`}>
        <h3>{title}</h3>
        {action}
      </div>
      {(detail || period) && (
        <div className={styles.entryMeta}>
          {detail && <p className={styles.detail}>{detail}</p>}
          {period && <span className={styles.period}>{period}</span>}
        </div>
      )}
      {children}
    </li>
  );
}

function PublicationEntry({ item, owner }: { item: Publication; owner: string }) {
  const doi = item.doi ? doiHref(item.doi) : '';
  const url = item.url ? safeLink(item.url) : undefined;
  const isPdf = Boolean(url && isPdfLink(item.url));
  const titleHref = doi || url;
  const links: { label: string; href: string }[] = [];
  if (doi) links.push({ label: 'DOI', href: doi });
  if (url) links.push({ label: isPdf ? 'PDF' : 'Publisher', href: url });
  return (
    <li className={styles.publication}>
      <span className={styles.publicationYear}>{item.year}</span>
      <div className={styles.publicationBody}>
        <h3>
          {titleHref ? (
            <a href={titleHref} target="_blank" rel="noopener noreferrer">
              {item.title}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            item.title
          )}
        </h3>
        {item.authors && (
          <p>
            {splitOwnerName(item.authors, owner).map((part, index) =>
              part.owner ? <strong key={index}>{part.text}</strong> : part.text,
            )}
          </p>
        )}
        {item.venue && (
          <p>
            <cite>{item.venue}</cite>
          </p>
        )}
        {!item.authors && !item.venue && item.citation && <p>{item.citation}</p>}
      </div>
      {links.length > 0 && (
        <div className={styles.publicationLinks}>
          {links.map((link) => (
            <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer">
              {link.label}
              <span className="sr-only"> for {item.title} (opens in a new tab)</span>
            </a>
          ))}
        </div>
      )}
    </li>
  );
}

export function PublicationList({ items, owner }: { items: Publication[]; owner: string }) {
  return (
    <ol className={styles.publications}>
      {items.map((item) => (
        <PublicationEntry key={item.id} item={item} owner={owner} />
      ))}
    </ol>
  );
}

export function PublicationTabs({
  base,
  counts,
  selected,
  year,
  current = true,
}: {
  base: string;
  counts: PublicationTypeCounts;
  selected?: keyof typeof publicationTypes;
  year?: number;
  current?: boolean;
}) {
  const types = (Object.keys(publicationTypes) as (keyof typeof publicationTypes)[]).filter(
    (type) => counts[type],
  );
  const total = types.reduce((sum, type) => sum + (counts[type] ?? 0), 0);
  const href = (type?: string) => {
    const query = new URLSearchParams({ ...(type ? { type } : {}), ...(year ? { year: String(year) } : {}) });
    return query.size ? `${base}?${query}` : base;
  };
  return (
    <nav className={styles.publicationTabs} aria-label="Publication types">
      {[
        { type: undefined, label: 'All', count: total },
        ...types.map((type) => ({
          type,
          label: publicationTypes[type],
          count: counts[type] ?? 0,
        })),
      ].map(({ type, label, count }) => (
        <Link
          key={label}
          href={href(type)}
          data-active={selected === type || undefined}
          aria-current={current && selected === type ? 'page' : undefined}
        >
          {label} <span>{count}</span>
        </Link>
      ))}
    </nav>
  );
}

export function PatentEntry({ item }: { item: Patent }) {
  const pdfHref = item.url && isPdfLink(item.url) ? safeLink(item.url) : undefined;
  return (
    <AcademicEntry
      title={item.title}
      detail={[item.inventors, item.identifier, item.status].filter(Boolean).join(' · ')}
      period={item.year?.toString()}
      action={pdfHref ? <PdfAction href={pdfHref} title={item.title} /> : undefined}
    >
      {item.description && <p className={styles.prose}>{item.description}</p>}
      {item.url && !pdfHref && <ExternalLink url={item.url}>View patent</ExternalLink>}
    </AcademicEntry>
  );
}

export function StudentCard({ student }: { student: Student }) {
  const photo = studentPhotoSchema.safeParse(student.imageUrl);
  const image = photo.success ? photo.data : '';
  const links = readStudentSocialLinks(student.socialLinks);
  const detail = [student.programme, student.supervisionRole].filter(Boolean).join(' · ');
  const period = student.periodText || student.graduationYear?.toString();
  return (
    <li className={styles.entry}>
      <div className={image ? studentStyles.withPhoto : undefined}>
        {image && <FacultyPortrait name={student.name} image={image} variant="round" loading="lazy" />}
        <div className={studentStyles.content}>
          <div className={styles.entryHeading}>
            <h3>{student.name}</h3>
          </div>
          {(detail || period) && (
            <div className={styles.entryMeta}>
              {detail && <p className={styles.detail}>{detail}</p>}
              {period && <span className={styles.period}>{period}</span>}
            </div>
          )}
          {(student.biography || student.researchTopic) && (
            <details className={studentStyles.more}>
              <summary>Read bio and research</summary>
              {student.biography && <p>{student.biography}</p>}
              {student.researchTopic && (
                <p>
                  <strong>Research:</strong> {student.researchTopic}
                </p>
              )}
            </details>
          )}
          {links.length > 0 && (
            <ul className={studentStyles.links} aria-label={`Links for ${student.name}`}>
              {links.map((link) => (
                <li key={link.platform}>
                  <ExternalLink url={link.url}>{STUDENT_LINK_LABELS[link.platform]}</ExternalLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

function ViewAll({
  href,
  label,
  shown,
  total,
}: {
  href: string;
  label: string;
  shown: number;
  total: number;
}) {
  return (
    <div className={styles.viewAll}>
      <span>
        Showing {shown} of {total}
      </span>
      <Link href={href} target="_blank" rel="noopener noreferrer">
        View all {label}
        <span className="sr-only"> (opens in a new tab)</span>
      </Link>
    </div>
  );
}

export default function FacultyProfile({ profile, totals }: { profile: Profile; totals?: CollectionTotals }) {
  const academic = profile.revisions[0];
  const website = safeLink(profile.websiteUrl);
  const tags = academic?.researchTags ?? [];
  const research = Boolean(tags.length || profile.interests || academic?.researchOverview);
  const contact = Boolean(profile.publicEmail || website || academic?.officeAddress || academic?.publicPhone);
  const sections: { id: string; title: string; content: ReactNode }[] = [];
  if (research)
    sections.push({
      id: 'research',
      title: 'Research areas',
      content: (
        <>
          {tags.length ? (
            <ul className={styles.tags}>
              {tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          ) : (
            profile.interests && <p className={styles.prose}>{profile.interests}</p>
          )}
          {academic?.researchOverview && <p className={styles.prose}>{academic.researchOverview}</p>}
        </>
      ),
    });
  if (academic?.education.length)
    sections.push({
      id: 'education',
      title: 'Education',
      content: (
        <ul>
          {academic.education.map((item) => (
            <AcademicEntry
              key={item.id}
              title={item.title}
              detail={item.institution}
              period={item.periodText}
            >
              {item.description && <p className={styles.prose}>{item.description}</p>}
            </AcademicEntry>
          ))}
        </ul>
      ),
    });
  if (academic?.experience.length)
    sections.push({
      id: 'experience',
      title: 'Work experience',
      content: (
        <ul>
          {academic.experience.map((item) => (
            <AcademicEntry
              key={item.id}
              title={item.title}
              detail={item.organisation}
              period={item.periodText}
            >
              {item.description && <p className={styles.prose}>{item.description}</p>}
            </AcademicEntry>
          ))}
        </ul>
      ),
    });
  if (academic?.courses.length)
    sections.push({
      id: 'teaching',
      title: 'Teaching',
      content: (
        <div className={styles.columns}>
          {(['CURRENT', 'PREVIOUS'] as const).map((status) => {
            const courses = academic.courses.filter((item) => item.status === status);
            if (!courses.length) return null;
            return (
              <div key={status} className={styles.group}>
                <h3 className={styles.groupTitle}>
                  {status === 'CURRENT' ? 'Currently teaching' : 'Courses taught'}
                </h3>
                <ul>
                  {courses.map((item) => (
                    <AcademicEntry
                      key={item.id}
                      title={item.title}
                      detail={item.code}
                      period={item.periodText}
                    >
                      {item.description && <p className={styles.prose}>{item.description}</p>}
                    </AcademicEntry>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      ),
    });
  if (academic?.publications.length)
    sections.push({
      id: 'publications',
      title: 'Publications',
      content: (
        <>
          {totals && (
            <PublicationTabs
              base={`/people/${profile.slug}/publications`}
              counts={totals.publicationTypes}
              current={false}
            />
          )}
          <PublicationList items={academic.publications.slice(0, 6)} owner={profile.name} />
          {totals && totals.publications > academic.publications.length && (
            <ViewAll
              href={`/people/${profile.slug}/publications`}
              label="publications"
              shown={academic.publications.length}
              total={totals.publications}
            />
          )}
        </>
      ),
    });
  if (academic?.patents.length)
    sections.push({
      id: 'patents',
      title: 'Patents',
      content: (
        <>
          <ul>
            {academic.patents.slice(0, 6).map((item) => (
              <PatentEntry key={item.id} item={item} />
            ))}
          </ul>
          {totals && totals.patents > academic.patents.length && (
            <ViewAll
              href={`/people/${profile.slug}/patents`}
              label="patents"
              shown={academic.patents.length}
              total={totals.patents}
            />
          )}
        </>
      ),
    });
  if (academic?.students.length)
    (['GRADUATED', 'CURRENT'] as const).forEach((status) => {
      const students = academic.students.filter((item) => item.status === status);
      if (students.length)
        sections.push({
          id: status === 'CURRENT' ? 'current-students' : 'graduated-students',
          title: status === 'CURRENT' ? 'Current students' : 'Graduated students',
          content: (
            <>
              <ul className={styles.students}>
                {students.slice(0, 6).map((item) => (
                  <StudentCard key={item.id} student={item} />
                ))}
              </ul>
              {totals && totals[status === 'CURRENT' ? 'current' : 'graduated'] > students.length && (
                <ViewAll
                  href={`/people/${profile.slug}/students?status=${status === 'CURRENT' ? 'current' : 'graduated'}`}
                  label={`${status === 'CURRENT' ? 'current' : 'graduated'} students`}
                  shown={students.length}
                  total={totals[status === 'CURRENT' ? 'current' : 'graduated']}
                />
              )}
            </>
          ),
        });
    });
  if (contact)
    sections.push({
      id: 'contact',
      title: 'Office & contact',
      content: (
        <dl className={styles.contact}>
          {profile.publicEmail && (
            <div>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${profile.publicEmail}`}>{profile.publicEmail}</a>
              </dd>
            </div>
          )}
          {academic?.officeAddress && (
            <div>
              <dt>Office</dt>
              <dd className={styles.prose}>{academic.officeAddress}</dd>
            </div>
          )}
          {academic?.publicPhone && (
            <div>
              <dt>Phone</dt>
              <dd>{academic.publicPhone}</dd>
            </div>
          )}
          {website && (
            <div>
              <dt>Website</dt>
              <dd>
                <ExternalLink url={website}>Personal website</ExternalLink>
              </dd>
            </div>
          )}
        </dl>
      ),
    });

  const standard = new Map(sections.map((section) => [section.id, section]));
  const customSections = academic?.customSections ?? [];
  const pageSections = pageLayout(customSections).flatMap((item) => {
    if (item.kind === 'standard') return standard.get(item.id) ?? [];
    const { heading, subheading, description } = customSections[item.index];
    return {
      id: `custom-section-${item.index + 1}`,
      title: heading,
      // A section with only a heading shows just the heading.
      content:
        subheading || description ? (
          <CustomSectionContent subheading={subheading} description={description} />
        ) : null,
    };
  });

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <div className={styles.shell}>
          <header className={styles.header}>
            <div className={styles.profileAside}>
              <div className={styles.portrait}>
                <FacultyPortrait name={profile.name} image={profile.imageUrl || undefined} />
              </div>
              {contact && (
                <div className={styles.contactPanel}>
                  <p className={styles.contactLabel}>Contact & links</p>
                  {profile.publicEmail && <a href={`mailto:${profile.publicEmail}`}>{profile.publicEmail}</a>}
                  {academic?.publicPhone && (
                    <a href={`tel:${academic.publicPhone}`}>{academic.publicPhone}</a>
                  )}
                  {academic?.officeAddress && <p>{academic.officeAddress}</p>}
                  {website && <ExternalLink url={website}>Personal website</ExternalLink>}
                </div>
              )}
            </div>
            <div className={styles.intro}>
              <div className={styles.identity}>
                <h1>{profile.name}</h1>
                <p className={styles.designation}>{profile.designation || 'Core Faculty Member'}</p>
                <p className={styles.department}>{profile.department}</p>
              </div>
              {profile.biography && (
                <Biography
                  name={profile.name}
                  role={[profile.designation || 'Core Faculty Member', profile.department]
                    .filter(Boolean)
                    .join(' · ')}
                  text={profile.biography}
                />
              )}
            </div>
          </header>
          {pageSections.length > 0 && (
            <div className={styles.body}>
              <nav aria-label="Profile sections" className={styles.navigation}>
                <ul>
                  {pageSections.map((section) => (
                    <li key={section.id}>
                      {/* Long custom headings are shortened here; the full heading shows on hover. */}
                      <a href={`#${section.id}`} title={section.title}>
                        <span className={styles.navigationLabel}>{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className={styles.sections}>
                {pageSections.map((section) => (
                  <section
                    key={section.id}
                    id={section.id}
                    aria-labelledby={`${section.id}-heading`}
                    className={styles.section}
                  >
                    <div className={styles.sectionHeading}>
                      <img
                        src="/assets/divider-ornament.svg"
                        alt=""
                        aria-hidden="true"
                        width="22"
                        height="20"
                      />
                      <h2 id={`${section.id}-heading`}>{section.title}</h2>
                    </div>
                    {section.content && <div className={styles.sectionContent}>{section.content}</div>}
                  </section>
                ))}
              </div>
            </div>
          )}
          <Link href="/people" className={styles.back}>
            <span aria-hidden="true">←</span> Back to People
          </Link>
        </div>
      </div>
    </div>
  );
}
