/** @type {import('next').NextConfig} */
const nextConfig = {
  // Build output folder. Override with NEXT_DIST_DIR (e.g. `.next-check`) to run a test
  // build without touching the `.next` folder used by a running `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',

  // Enable React strict mode for highlighting potential problems
  reactStrictMode: true,

  // Image optimization configuration
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },

  // Environment variables exposed to the browser (prefix with NEXT_PUBLIC_)
  env: {
    APP_NAME: process.env.APP_NAME,
  },

  // Redirect and rewrite rules can be added here
  async redirects() {
    return [];
  },

  async rewrites() {
    return {
      beforeFiles: [
        // Files linked from the old WordPress site keep working after the migration.
        { source: '/wp-content/uploads/:path*', destination: '/uploads/legacy/:path*' },
      ],
      fallback: [
        // Any legacy file not committed to public/uploads/legacy/ is served from suza.ac.tz.
        { source: '/uploads/legacy/:path*', destination: 'https://suza.ac.tz/wp-content/uploads/:path*' },
      ],
    };
  },

  // HTTP security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        // Uploaded PDFs are shown inside our own pages (PDF viewer), so same-origin framing is allowed.
        source: '/uploads/:path*',
        headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
      },
    ];
  },
};

module.exports = nextConfig;
