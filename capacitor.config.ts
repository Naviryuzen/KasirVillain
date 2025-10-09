import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor configuration for remote URL mode.
 * Update CAPACITOR_REMOTE_URL env var (or replace the default string)
 * with the deployed Next.js base URL.
 */
const config: CapacitorConfig = {
  appId: 'com.pos.app',
  appName: 'Kasir POS',
  webDir: 'public',
  bundledWebRuntime: false,
  server: {
    url: process.env.CAPACITOR_REMOTE_URL || 'http://10.0.2.2:3000',
    cleartext: true,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
