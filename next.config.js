import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.matelioverse.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cdn.madoverbuildings.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'matelioverse.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
    ],
  },
  // Public, read-only catalogue data may be read from other origins (app web build, partners).
  async headers() {
    const cors = [
      { key: 'Access-Control-Allow-Origin', value: '*' },
      { key: 'Access-Control-Allow-Methods', value: 'GET' },
    ];
    return [
      { source: '/api/products', headers: cors },
      { source: '/api/categories', headers: cors },
      { source: '/api/hubs', headers: cors },
    ];
  },
  webpack: (config) => {
    config.resolve.alias['@'] = path.resolve(__dirname);
    return config;
  },
};

export default nextConfig;
