import { readSignedInRole } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

const ACCOUNT_LINKS: Record<string, { label: string; href: string }> = {
  ADMIN: { label: 'Admin dashboard', href: '/admin' },
  CORE_FACULTY: { label: 'My profile', href: '/faculty' },
};

/** Which account link public pages should show. Public pages are cached, so they ask after loading. */
export async function GET(request: Request) {
  let role: string | null = null;
  // Most visitors have no session cookie: answer them without touching Redis or the database.
  if (request.headers.get('cookie')?.includes('ctiks.session_token')) {
    // An outage here should only leave the "Log In" link in place.
    role = await readSignedInRole(request.headers).catch(() => null);
  }
  return Response.json(
    { account: (role && ACCOUNT_LINKS[role]) ?? null },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
