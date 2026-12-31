import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';

const EXCLUDED_SITEMAP_PATHS = new Set(['/email-logs', '/links', '/404']);

const PILLAR_PATHS = new Set([
  '/ai-audit',
  '/funding-advisory',
  '/richard-mckellar',
  '/ventures',
  '/case-studies',
  '/speaking-and-media',
  '/fractional-caio',
  '/fractional-fde',
  '/fractional-caio-vs-fde',
  '/institute-for-ai-adoption',
]);

// <lastmod> is the only optional sitemap field Google uses (it ignores
// <priority> and <changefreq>), and only when it is accurate. Blog posts carry
// a real date in frontmatter, so they get one; other pages have no reliable
// modification date and get none rather than a made-up one.
const BLOG_DIR = new URL('./src/content/blog/', import.meta.url);
const BLOG_LASTMOD = new Map(
  readdirSync(BLOG_DIR)
    .filter((file) => /\.mdx?$/.test(file) && !file.startsWith('_'))
    .map((file) => {
      const frontmatter = readFileSync(new URL(file, BLOG_DIR), 'utf8').split(/^---\s*$/m)[1] || '';
      const field = (name) => (frontmatter.match(new RegExp(`^${name}:\\s*"?([^"\\n]+)"?`, 'm')) || [])[1];
      const parsed = new Date(field('dateModified') || field('date') || '');
      const slug = file.replace(/\.mdx?$/, '');
      return [`/blog/${slug}`, Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString().split('T')[0]];
    }),
);

// https://astro.build/config
export default defineConfig({
  site: 'https://mckellar.dev',
  // Pure static. Pages build to dist/ root (Vercel outputDirectory: "dist").
  // The /api/inquiry lead-capture route is served as a standalone Vercel
  // serverless function from api/inquiry.ts (see repo root), so no server
  // adapter is required and Inquire submissions still work on Vercel.
  output: 'static',
  integrations: [
    react(),
    tailwind({
      configFile: './tailwind.config.js',
    }),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, '') || '/';
        if (EXCLUDED_SITEMAP_PATHS.has(pathname)) return false;
        if (pathname.startsWith('/api/')) return false;
        return true;
      },
      serialize: (item) => {
        const pathname = new URL(item.url).pathname.replace(/\/+$/, '') || '/';
        const normalizedUrl =
          pathname === '/' ? 'https://mckellar.dev/' : `https://mckellar.dev${pathname}`;

        if (pathname === '/') {
          return { ...item, url: normalizedUrl, changefreq: ChangeFreqEnum.WEEKLY, priority: 1.0 };
        }
        if (PILLAR_PATHS.has(pathname)) {
          return { ...item, url: normalizedUrl, changefreq: ChangeFreqEnum.WEEKLY, priority: 0.9 };
        }
        if (pathname === '/blog') {
          return { ...item, url: normalizedUrl, changefreq: ChangeFreqEnum.WEEKLY, priority: 0.85 };
        }
        if (pathname.startsWith('/blog/')) {
          return {
            ...item,
            url: normalizedUrl,
            changefreq: ChangeFreqEnum.MONTHLY,
            priority: 0.8,
            ...(BLOG_LASTMOD.get(pathname) ? { lastmod: BLOG_LASTMOD.get(pathname) } : {}),
          };
        }
        return { ...item, url: normalizedUrl, changefreq: ChangeFreqEnum.MONTHLY, priority: 0.6 };
      },
    }),
  ],
});
