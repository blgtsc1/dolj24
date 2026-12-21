import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  allowedDevOrigins: [
    '**.run.app',
    '*.run.app',
    '**.google.com',
    'aistudio.google.com',
    '127.0.0.1',
  ],
  async redirects() {
    return [
      {
        source: '/icon.png',
        destination: '/icon-192.png',
        permanent: true,
      },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
};

export default nextConfig;
