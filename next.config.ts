// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: process.env.VERCEL === '1' || process.env.CI === 'true',
  },
  // typescript: {
  //   ignoreBuildErrors: process.env.VERCEL === '1' || process.env.CI === 'true',
  // },
};

module.exports = nextConfig;