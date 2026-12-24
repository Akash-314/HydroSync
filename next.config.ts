import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function createNextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    // Isolate dev server artifacts from `next build` so running a production build
    // never deletes or collides with a running `next dev` CSS/JS chunk cache.
    distDir: isDevServer ? '.next-dev' : '.next',
    reactStrictMode: true,
    poweredByHeader: false,
    experimental: {
      optimizePackageImports: ['lucide-react'],
    },
    compiler: {
      removeConsole:
        process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
    },
    async headers() {
      if (process.env.NODE_ENV !== 'production') {
        return [];
      }
      return [
        {
          source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
          headers: [
            {
              key: 'X-DNS-Prefetch-Control',
              value: 'on',
            },
            {
              key: 'X-XSS-Protection',
              value: '1; mode=block',
            },
            {
              key: 'X-Frame-Options',
              value: 'SAMEORIGIN',
            },
            {
              key: 'X-Content-Type-Options',
              value: 'nosniff',
            },
            {
              key: 'Referrer-Policy',
              value: 'strict-origin-when-cross-origin',
            },
            {
              key: 'Permissions-Policy',
              value: 'camera=(), microphone=(), geolocation=()',
            },
          ],
        },
      ];
    },
  };
}
