import type { ReactNode } from 'react';

/** A section heading that shows or hides the section's body when tapped. */
export default function SectionToggle({
  expanded,
  controls,
  onToggle,
  children,
}: {
  expanded: boolean;
  controls: string;
  onToggle: (expanded: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      className="group inline-flex max-w-full items-center gap-2 text-left"
      onClick={() => onToggle(!expanded)}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`h-5 w-5 shrink-0 fill-none stroke-current stroke-2 text-stone-400 transition-transform group-hover:text-ctiks-maroon ${expanded ? 'rotate-90' : ''}`}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="m9 6 6 6-6 6" />
      </svg>
      <span className="min-w-0 break-words">{children}</span>
    </button>
  );
}
