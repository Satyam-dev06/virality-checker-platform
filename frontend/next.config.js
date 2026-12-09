/**
 * @type {import('next').NextConfig}
 *
 * Note: a previous `pageExtensions: ['page.tsx', ...]` entry was removed —
 * it prevented Next.js 15 from detecting ANY App Router routes (every page
 * 404'd at runtime and only /404 was built). The `page.tsx` file naming is
 * already the App Router convention, so the option was redundant.
 */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
}

module.exports = nextConfig
