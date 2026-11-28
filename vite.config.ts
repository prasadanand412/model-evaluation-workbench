import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { seo } from './src/site/seo';

export default defineConfig(({ command, mode }) => {
  const { SITE_ORIGIN } = loadEnv(mode, process.cwd(), 'SITE_ORIGIN');
  const base =
    command === 'build'
      ? process.env.VITE_BASE_PATH ||
        (process.env.VERCEL || SITE_ORIGIN ? '/' : './')
      : '/';
  if (SITE_ORIGIN && !/^\/(?:[\w.-]+\/)*$/.test(base)) {
    throw new Error(
      'With SITE_ORIGIN, VITE_BASE_PATH must be / or a slash-delimited site path ending in /.',
    );
  }
  return {
    appType: 'mpa',
    plugins: [
      react(),
      seo(base, command === 'build' ? SITE_ORIGIN : undefined),
    ],
    base,
  };
});
