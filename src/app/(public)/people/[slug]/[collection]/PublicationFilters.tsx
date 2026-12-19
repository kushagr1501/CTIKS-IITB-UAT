'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './ProfileCollection.module.css';

const CHIP_YEARS = 5;

type Props = { base: string; type: string; years: number[]; selectedYear?: number };

export default function PublicationFilters({ base, type, years, selectedYear }: Props) {
  const router = useRouter();
  const href = (year?: number) => {
    const query = new URLSearchParams({ ...(type ? { type } : {}), ...(year ? { year: String(year) } : {}) });
    return `${base}${query.size ? `?${query}` : ''}`;
  };
  const chips = years.slice(0, CHIP_YEARS);
  const earlier = years.slice(CHIP_YEARS);
  const earlierSelected = earlier.includes(selectedYear ?? 0);

  return (
    <nav className={styles.years} aria-label="Filter by year">
      {[undefined, ...chips].map((year) => (
        <Link
          key={year ?? 'all'}
          href={href(year)}
          scroll={false}
          aria-current={year === selectedYear ? 'page' : undefined}
        >
          {year ?? 'All years'}
        </Link>
      ))}
      {earlier.length > 0 && (
        <select
          aria-label="Earlier years"
          data-active={earlierSelected || undefined}
          value={earlierSelected ? selectedYear : ''}
          onChange={(event) => router.replace(href(Number(event.target.value)), { scroll: false })}
        >
          <option value="" disabled>
            Earlier
          </option>
          {earlier.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
      )}
    </nav>
  );
}
