import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Plugin } from 'vite';
import { Landing } from '../app/Landing';
import { Onboarding } from '../app/Onboarding';
import { SiteHeader } from '../app/SiteHeader';
import { guides, home, siteName } from './guides';

type Metadata = { title: string; description: string };

export function seo(base: string, originSetting: string | undefined): Plugin {
  const origin = originSetting ? new URL(originSetting) : undefined;
  if (
    origin &&
    (origin.protocol !== 'https:' ||
      origin.pathname !== '/' ||
      origin.username ||
      origin.password ||
      origin.search ||
      origin.hash)
  ) {
    throw new Error(
      'SITE_ORIGIN must be an HTTPS origin without a path, credentials, query, or fragment.',
    );
  }
  const absolute = (slug = '') =>
    origin && new URL(base + (slug ? slug + '/' : ''), origin).href;
  const escape = (value: string) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
  const meta = (key: string, content: string) =>
    `<meta ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escape(content)}">`;
  const schema = (nodes: object[]) =>
    `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replaceAll('<', '\\u003c')}</script>`;
  const title = (guide: (typeof guides)[number]) =>
    guide.heading + ' | ' + siteName;

  function metadata(page: Metadata, slug = '') {
    const url = absolute(slug);
    const socialImage =
      origin && new URL(base + 'social-preview.png', origin).href;
    return [
      meta('description', page.description),
      meta('og:type', slug ? 'article' : 'website'),
      meta('og:site_name', siteName),
      meta('og:locale', 'en_US'),
      meta('og:title', page.title),
      meta('og:description', page.description),
      meta('twitter:card', socialImage ? 'summary_large_image' : 'summary'),
      meta('twitter:title', page.title),
      meta('twitter:description', page.description),
      ...(url && socialImage
        ? [
            `<link rel="canonical" href="${escape(url)}">`,
            meta('og:url', url),
            meta('og:image', socialImage),
            meta(
              'og:image:alt',
              'Single-run workbench showing metrics for a synthetic prediction CSV',
            ),
            meta('twitter:image', socialImage),
            meta(
              'twitter:image:alt',
              'Single-run workbench showing metrics for a synthetic prediction CSV',
            ),
          ]
        : []),
    ].join('\n');
  }

  function guideHtml(guide: (typeof guides)[number]) {
    const prefix = base === './' ? '../' : base;
    const url = absolute(guide.slug);
    const root = absolute();
    const links = guides
      .filter((other) => other !== guide)
      .map((other) => `<a href="${prefix}${other.slug}/">${other.label}</a>`)
      .join('\n');
    const page = { title: title(guide), description: guide.description };
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="color-scheme" content="light">
<title>${escape(page.title)}</title>
<link rel="icon" href="${prefix}favicon.svg">
<link rel="stylesheet" href="${prefix}guides.css">
${metadata(page, guide.slug)}
${schema([
  {
    '@type': 'WebPage',
    name: guide.heading,
    description: guide.description,
    inLanguage: 'en',
    ...(url && { url }),
  },
  ...(url && root
    ? [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: siteName, item: root },
            { '@type': 'ListItem', position: 2, name: guide.label, item: url },
          ],
        },
      ]
    : []),
])}
</head>
<body>
<header><a href="${prefix}"><img src="${prefix}favicon.svg" width="26" height="26" alt="">${siteName}</a></header>
<main>
<nav aria-label="Breadcrumb"><a href="${prefix}">Home</a> / <span aria-current="page">${guide.label}</span></nav>
<article><h1>${guide.heading}</h1>${guide.body}</article>
<p><a class="cta" href="${prefix}#onboarding">Open the workbench</a></p>
<nav class="related" aria-label="Related workbench guides">${links}</nav>
</main>
</body>
</html>`;
  }

  const robots =
    'User-agent: *\nDisallow:\n' +
    (origin ? `Sitemap: ${absolute()}sitemap.xml\n` : '');
  const sitemap =
    origin &&
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...guides.map(({ slug }) => slug)].map((slug) => `  <url><loc>${escape(absolute(slug)!)}</loc></url>`).join('\n')}
</urlset>
`;

  return {
    name: 'workbench-public-pages',
    transformIndexHtml(html) {
      if (!html.includes('<!-- Public landing -->')) return html;
      const url = absolute();
      const markup = renderToStaticMarkup(
        <div className="static-landing">
          <SiteHeader />
          <main>
            <Landing focusTitle={false} />
            <Onboarding />
            <noscript>
              <p>
                Enable JavaScript to import predictions. The guides above are
                available without JavaScript.
              </p>
            </noscript>
          </main>
        </div>,
      );
      return html
        .replace(
          '<title>Model Evaluation Workbench</title>',
          `<title>${home.title}</title>`,
        )
        .replace('<!-- Public landing -->', markup)
        .replace(
          '<!-- SEO head -->',
          metadata(home) +
            '\n' +
            schema([
              {
                '@type': 'WebSite',
                name: siteName,
                description: home.description,
                inLanguage: 'en',
                ...(url && { url }),
              },
              {
                '@type': ['SoftwareApplication', 'WebApplication'],
                name: siteName,
                description: home.description,
                applicationCategory: 'DeveloperApplication',
                isAccessibleForFree: true,
                ...(url && { url }),
              },
            ]),
        );
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD'))
          return next();
        const { pathname } = new URL(req.url, 'http://localhost');
        const guide = guides.find(
          ({ slug }) =>
            pathname === `/${slug}/` ||
            pathname === `/${slug}/index.html` ||
            pathname === `/${slug}`,
        );
        if (guide) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(guideHtml(guide));
        } else if (pathname === '/robots.txt') {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(robots);
        } else if (pathname === '/sitemap.xml') {
          res.statusCode = sitemap ? 200 : 404;
          res.setHeader(
            'Content-Type',
            sitemap
              ? 'application/xml; charset=utf-8'
              : 'text/plain; charset=utf-8',
          );
          res.end(sitemap ?? 'Sitemap requires SITE_ORIGIN.');
        } else next();
      });
    },
    generateBundle() {
      for (const guide of guides) {
        this.emitFile({
          type: 'asset',
          fileName: guide.slug + '/index.html',
          source: guideHtml(guide),
        });
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (sitemap) {
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: sitemap,
        });
        this.emitFile({
          type: 'asset',
          fileName: 'social-preview.png',
          source: readFileSync('docs/screenshots/single-run.png'),
        });
      }
    },
  };
}
