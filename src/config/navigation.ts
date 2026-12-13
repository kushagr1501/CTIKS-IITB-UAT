export type NavigationLink = {
  label: string;
  href: string;
  children?: NavigationLink[];
  /** Replaced by the signed-in person's own account link, when there is one. */
  account?: true;
};

export type FooterColumn = {
  heading: string;
  links: NavigationLink[];
};

export const NAV_ITEMS: NavigationLink[] = [
  { label: 'Home', href: '/' },
  { label: 'People', href: '/people' },
  { label: 'Research', href: '/research' },
  { label: 'Academics', href: '/academics' },
  { label: 'Projects', href: '/projects' },
  {
    label: 'Activities',
    href: '/activities',
    children: [
      { label: 'News', href: '/news' },
      { label: 'Announcements', href: '/announcements' },
      { label: 'Events', href: '/events' },
    ],
  },
  { label: 'Resources', href: '/resources' },
  { label: 'Contact us', href: '/contact-us' },
];

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: 'Quick Links',
    links: [
      { label: 'About Us', href: '/about-us' },
      { label: 'People', href: '/people' },
      { label: 'Research', href: '/research' },
      { label: 'Academics', href: '/academics' },
      { label: 'Contact Us', href: '/contact-us' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'IIT Bombay', href: 'https://www.iitb.ac.in/' },
      { label: 'Announcements', href: '/announcements' },
      { label: 'News', href: '/news' },
      { label: 'Events', href: '/events' },
    ],
  },
  {
    heading: 'Account',
    links: [{ label: 'Log In', href: '/login', account: true }],
  },
];
