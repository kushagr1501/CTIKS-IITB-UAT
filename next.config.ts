import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  distDir: process.env.CTIKS_TEST_DIST_DIR ?? '.next',
  // Static pages default to s-maxage=1y, so the IITB Varnish edge served pre-deploy HTML
  // that pointed at deleted CSS/JS chunks. Pages now revalidate (src/app/layout.tsx), and
  // this caps how long an edge may keep serving a stale copy while it refetches.
  expireTime: 3600,
  serverExternalPackages: ['argon2', '@prisma/client', '@prisma/adapter-pg', 'pg'],
  async headers() {
    const base = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      {
        key: 'Content-Security-Policy',
        value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
      },
    ];
    if (process.env.NODE_ENV === 'production')
      base.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' });
    return [
      { source: '/:path*', headers: base },
      // Client-side navigation (RSC) responses must never be stored by a shared cache.
      // Next's 307 "_rsc" redirect has no Cache-Control or Vary header, so Varnish stored it under
      // the plain page URL and redirected every ordinary visitor for ~2 minutes. Cached RSC payloads
      // would also outlive a deploy and reference deleted chunks, like stale HTML does.
      {
        source: '/:path*',
        has: [{ type: 'header', key: 'rsc' }],
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
          {
            key: 'Vary',
            value: 'rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch',
          },
        ],
      },
      { source: '/admin/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
      { source: '/faculty/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  async redirects() {
    return [
      { source: '/about', destination: '/about-us', permanent: true },
      { source: '/eventspage', destination: '/events', permanent: true },
    ];
  },
};

export default nextConfig;
