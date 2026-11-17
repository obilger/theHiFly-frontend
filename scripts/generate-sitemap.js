const fs = require('fs');
const path = require('path');

const BASE_URL = 'https://thehifly.com';
const LANGUAGES = ['en', 'fr', 'de', 'es', 'it'];

const PAGES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/pricing/', changefreq: 'weekly', priority: '0.9' },
  { path: '/chart/', changefreq: 'daily', priority: '0.9' },
  { path: '/support/', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy/', changefreq: 'monthly', priority: '0.5' },
  { path: '/terms/', changefreq: 'monthly', priority: '0.5' },
  { path: '/legal/', changefreq: 'monthly', priority: '0.5' },
];

function generateSitemapXml() {
  const today = new Date().toISOString().split('T')[0];

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const page of PAGES) {
    const normalizedPath = page.path === '/' ? '/' : page.path.replace(/\/?$/, '/');
    const pageUrl = `${BASE_URL}${normalizedPath}`;
    const alternateUrls = Object.fromEntries(
      LANGUAGES.map((lang) => [
        lang,
        lang === 'en' ? pageUrl : `${pageUrl}?lang=${lang}`,
      ])
    );

    // Each localized URL gets its own sitemap entry and the complete reciprocal hreflang set.
    for (const lang of LANGUAGES) {
      lines.push('  <url>');
      lines.push(`    <loc>${alternateUrls[lang]}</loc>`);
      lines.push(`    <lastmod>${today}</lastmod>`);
      lines.push(`    <changefreq>${page.changefreq}</changefreq>`);
      lines.push(`    <priority>${page.priority}</priority>`);
      lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl}" />`);

      for (const alternateLang of LANGUAGES) {
        const href = alternateUrls[alternateLang].replace(/&/g, '&amp;');
        lines.push(`    <xhtml:link rel="alternate" hreflang="${alternateLang}" href="${href}" />`);
      }
      lines.push('  </url>');
    }
  }

  lines.push('</urlset>');
  lines.push('');
  return lines.join('\n');
}

const xmlContent = generateSitemapXml();
const outputPath = path.join(__dirname, '../public/sitemap.xml');
fs.writeFileSync(outputPath, xmlContent, 'utf8');
console.log(`Successfully generated sitemap at ${outputPath}`);

// Also generate sitemaps.xml alias to gracefully handle Search Console typo and external crawler variations
const aliasPath = path.join(__dirname, '../public/sitemaps.xml');
fs.writeFileSync(aliasPath, xmlContent, 'utf8');
console.log(`Successfully generated sitemap alias at ${aliasPath}`);
