// @ts-check
import { defineConfig } from 'astro/config';

// In CI the workflow passes the real GitHub Pages URL and base path
// (works for both tuunit.github.io/<repo> and the custom domain).
export default defineConfig({
  site: process.env.SITE_URL || 'https://bruno-geht-in-rente.de',
  base: process.env.BASE_PATH || '/',
});
