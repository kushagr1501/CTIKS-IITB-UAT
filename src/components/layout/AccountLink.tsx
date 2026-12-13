'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

type Account = { label: string; href: string };

/**
 * Public pages are cached for every visitor, so they always render the signed-out link.
 * After loading, this asks the server whether this browser is signed in.
 */
export default function AccountLink({ signedOut }: { signedOut: Account }) {
  const pathname = usePathname();
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/account/session', { cache: 'no-store', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { account: null }))
      .then((result: { account: Account | null }) => setAccount(result.account))
      .catch(() => {
        if (!controller.signal.aborted) setAccount(null);
      });
    return () => controller.abort();
    // Checked again after each navigation, so signing in or out is reflected without a reload.
  }, [pathname]);

  const link = account ?? signedOut;
  return <Link href={link.href}>{link.label}</Link>;
}
