const fs = require('fs');
const path = require('path');

const BUILD_DIR = path.join(__dirname, '../build');
const TEMPLATE_HTML_PATH = path.join(BUILD_DIR, 'index.html');

if (!fs.existsSync(TEMPLATE_HTML_PATH)) {
  console.log('Build index.html not found, skipping SSG prerender.');
  process.exit(0);
}

const templateHtml = fs.readFileSync(TEMPLATE_HTML_PATH, 'utf8');

const translations = loadTranslations();
const LANGUAGES = ['en', 'fr', 'de', 'es', 'it'];

// Dedicated metadata & prerendered content for each public multi-page route
const PAGES_CONFIG = [
  {
    route: 'pricing',
    title: 'theHiFly — Pro Pricing & Plans',
    description: esc(tr('en', 'subscription.benefit1') + '. ' + tr('en', 'landing.pricingSubtitle')),
    canonical: 'https://thehifly.com/pricing/',
    contentHtml: `
      <div class="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white text-center">theHiFly Pro Plans & Pricing</h1>
        <p class="text-sm sm:text-base text-gray-400 text-center max-w-2xl mx-auto mt-4">${esc(tr('en', 'landing.pricingSubtitle'))}</p>
        <div class="p-4 mx-auto mt-6 max-w-3xl rounded-xl border border-[#2962ff]/30">
          <p class="font-bold text-white">${esc(tr('en', 'subscription.benefitsCallout'))}</p>
          <ul class="mt-2 list-disc pl-5 text-sm text-gray-300">
            ${['workspaceBenefit', 'watchlistBenefit', 'benefit2', 'benefit3', 'benefit4'].map(key => '<li>' + esc(tr('en', 'subscription.' + key)) + '</li>').join('')}
          </ul>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto mt-12">
          <div class="p-6 rounded-2xl bg-[#1e222d] border border-[#2a2e39]">
            <h2 class="text-xl font-bold text-white">Monthly Plan</h2>
            <div class="text-3xl font-extrabold text-white mt-2">1.99 € <span class="text-sm text-gray-400">/ month</span></div>
            <p class="text-sm text-gray-400 mt-2">Billed monthly, full access to all institutional features.</p>
          </div>
          <div class="p-6 rounded-2xl bg-[#1e222d] border border-[#2962ff]">
            <h2 class="text-xl font-bold text-white">Annual Plan</h2>
            <div class="text-3xl font-extrabold text-white mt-2">19.99 € <span class="text-sm text-gray-400">/ year</span></div>
            <p class="text-sm text-gray-400 mt-2">~1.67 €/month (-16% savings). Best value for active traders.</p>
          </div>
        </div>
      </div>
    `,
  },
  {
    route: 'support',
    title: 'theHiFly — Helpdesk & Customer Support',
    description: 'Get in touch with theHiFly technical support and trading desk assistance. Submit inquiries directly through our secure platform.',
    canonical: 'https://thehifly.com/support/',
    contentHtml: `
      <div class="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-white text-center">theHiFly Helpdesk & Support</h1>
        <p class="text-sm sm:text-base text-gray-400 text-center max-w-xl mx-auto mt-4">Our dedicated assistance team is available to help you with charts, PineScript, account settings, or subscriptions.</p>
        <div class="max-w-xl mx-auto mt-8 p-6 bg-[#1e222d] border border-[#2a2e39] rounded-2xl text-center">
          <p class="text-sm text-gray-300">Need direct assistance? Contact our verified support team through our secure platform or via email.</p>
        </div>
      </div>
    `,
  },
  {
    route: 'privacy',
    title: 'theHiFly — Privacy Policy & GDPR Compliance',
    description: 'Read theHiFly Privacy Policy. How theHiFly processes personal data, protects privacy, and respects your rights under the GDPR.',
    canonical: 'https://thehifly.com/privacy/',
    contentHtml: `
      <div class="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-white">Privacy Policy</h1>
        <div class="mt-6 space-y-4 text-sm text-gray-300">
          <p>theHiFly prioritizes the protection of your personal information and financial analysis workflows in compliance with the European General Data Protection Regulation (GDPR).</p>
          <h2 class="text-lg font-bold text-white pt-2">Data Collection & Usage</h2>
          <p>We only collect information strictly required to maintain your user account, synchronize your workspace configurations, and process secure subscription billing.</p>
          <h2 class="text-lg font-bold text-white pt-2">GDPR Rights & Permanent Erasure</h2>
          <p>You retain full rights to access, export, or permanently erase your user account and workspaces at any time.</p>
        </div>
      </div>
    `,
  },
  {
    route: 'terms',
    title: 'theHiFly — Terms of Service & Legal Disclaimer',
    description: 'Read theHiFly Terms of Service. Platform usage terms, non-financial advice disclaimers, and service availability agreements.',
    canonical: 'https://thehifly.com/terms/',
    contentHtml: `
      <div class="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-white">Terms of Service</h1>
        <div class="mt-6 space-y-4 text-sm text-gray-300">
          <p>By accessing the theHiFly platform, you agree to comply with our Terms of Service.</p>
          <h2 class="text-lg font-bold text-white pt-2">Strict Financial & Legal Disclaimer</h2>
          <p>theHiFly is an informational financial analysis tool and charting software. None of the charts, PineScript indicators, news feeds, or economic calendar alerts constitute financial, investment, or legal advice. Market data may be delayed depending on the exchange or data source.</p>
        </div>
      </div>
    `,
  },
  {
    route: 'legal',
    title: 'theHiFly — Legal Notices & Publisher Information',
    description: 'Legal notices, publisher identity, publication director, and hosting information for the theHiFly trading terminal.',
    canonical: 'https://thehifly.com/legal/',
    contentHtml: `
      <div class="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-white">Legal Notices</h1>
        <div class="mt-6 space-y-4 text-sm text-gray-300">
          <p>Legal notices and publisher identification for the theHiFly online charting platform.</p>
          <h2 class="text-lg font-bold text-white pt-2">Website Publisher</h2>
          <p>Olivier Bilger, 107 rue Jean Jaures, 92320 Chatillon, France (SIREN: 422 117 168).</p>
          <h2 class="text-lg font-bold text-white pt-2">Hosting</h2>
          <p>Cloudflare Inc. / IONOS SE</p>
        </div>
      </div>
    `,
  },
];

console.log('Generating pre-rendered multi-page directories with clean index.html files...');


function loadTranslations() {
  const vm = require('vm');
  const babel = require('@babel/core');
  const source = path.join(__dirname, '../src/i18n/translations.js');
  const compiled = babel.transformFileSync(source, {
    babelrc: false, configFile: false,
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  }).code;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require });
  return module.exports.translations;
}
function tr(lang, key) {
  const parts = key.split('.');
  const read = (locale) => parts.reduce((value, part) => value && value[part], locale);
  return read(translations[lang]) || read(translations.en) || key;
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function privacyContent(lang) {
  const t = key => esc(tr(lang, 'landing.' + key));
  return `<div id="privacy" class="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
    <div class="border-b border-[#2a2e39] pb-6"><h1 class="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">${t('privacyHeader')}</h1><p class="text-xs text-[#787b86] mt-2">${t('privacyLastUpdated')}</p></div>
    <div class="space-y-6 text-sm text-[#b2b5be] leading-relaxed">
      <p>${t('privacyIntro')}</p>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacyDataControllerTitle')}</h2><div class="p-4 bg-[#1e222d] border border-[#2a2e39] rounded-xl text-xs sm:text-sm text-white"><p>${t('privacyDataControllerDesc')}</p></div>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacyPurposesTitle')}</h2><p>${t('privacyPurposesDesc')}</p>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacySec1Title')}</h2><p>${t('privacySec1Intro')}</p>
      <ul class="list-disc pl-5 space-y-1.5"><li><strong>${t('privacySec1Account')}</strong> ${t('privacySec1AccountDesc')}</li><li><strong>${t('privacySec1Workspace')}</strong> ${t('privacySec1WorkspaceDesc')}</li><li><strong>${t('privacySec1Technical')}</strong> ${t('privacySec1TechnicalDesc')}</li></ul>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacyRetentionTitle')}</h2><p>${t('privacyRetentionDesc')}</p>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacySec2Title')}</h2><p>${t('privacySec2Desc')}</p>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacySec3Title')}</h2><p>${t('privacySec3Desc')}</p>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacyRightsTitle')}</h2><p>${t('privacyRightsDesc')}</p>
      <h2 class="text-lg font-bold text-white pt-2">${t('privacyContactTitle')}</h2><p>${t('privacyContactDesc')}</p>
    </div></div>`;
}
function localizedPrivacyHtml(template, lang, canonical, alternates) {
  const title = 'theHiFly — ' + tr(lang, 'landing.privacyHeader');
  const description = String(tr(lang, 'landing.privacyIntro')).replace(/\s+/g, ' ').trim();
  let html = template
    .replace(/<html([^>]*)>/i, (_, attrs) => '<html' + attrs.replace(/\s+lang=(["']).*?\1/i, '') + ' lang="' + lang + '">')
    .replace(/<title>.*?<\/title>/i, '<title>' + esc(title) + '</title>')
    .replace(/<meta name="title" content=".*?"\s*\/?>/i, '<meta name="title" content="' + esc(title) + '"/>')
    .replace(/<meta property="og:title" content=".*?"\s*\/?>/i, '<meta property="og:title" content="' + esc(title) + '"/>')
    .replace(/<meta name="twitter:title" content=".*?"\s*\/?>/i, '<meta name="twitter:title" content="' + esc(title) + '"/>')
    .replace(/<meta name="description" content=".*?"\s*\/?>/i, '<meta name="description" content="' + esc(description) + '"/>')
    .replace(/<meta property="og:description" content=".*?"\s*\/?>/i, '<meta property="og:description" content="' + esc(description) + '"/>')
    .replace(/<meta name="twitter:description" content=".*?"\s*\/?>/i, '<meta name="twitter:description" content="' + esc(description) + '"/>')
    .replace(/<link rel="canonical" href=".*?"\s*\/?>/i, '<link rel="canonical" href="' + canonical + '"/>')
    .replace(/<meta property="og:url" content=".*?"\s*\/?>/i, '<meta property="og:url" content="' + canonical + '"/>')
    .replace(/<meta name="twitter:url" content=".*?"\s*\/?>/i, '<meta name="twitter:url" content="' + canonical + '"/>')
    .replace(/<div id="root"><\/div>/i, '<div id="root">' + privacyContent(lang) + '</div>');
  html = html.replace(/<link rel="alternate" hreflang="[^"]+"[^>]*>/gi, '');
  return html.replace('</head>', alternates + '</head>');
}

for (const page of PAGES_CONFIG) {
  const pageDir = path.join(BUILD_DIR, page.route);
  if (!fs.existsSync(pageDir)) {
    fs.mkdirSync(pageDir, { recursive: true });
  }

  let pageHtml = templateHtml;

  // Replace Title
  pageHtml = pageHtml.replace(
    /<title>.*?<\/title>/i,
    `<title>${page.title}</title>`
  );
  pageHtml = pageHtml.replace(
    /<meta name="title" content=".*?"\/?>/i,
    `<meta name="title" content="${page.title}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta property="og:title" content=".*?"\/?>/i,
    `<meta property="og:title" content="${page.title}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta name="twitter:title" content=".*?"\/?>/i,
    `<meta name="twitter:title" content="${page.title}"/>`
  );

  // Replace Description
  pageHtml = pageHtml.replace(
    /<meta name="description" content=".*?"\s*\/?>/i,
    `<meta name="description" content="${page.description}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta property="og:description" content=".*?"\s*\/?>/i,
    `<meta property="og:description" content="${page.description}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta name="twitter:description" content=".*?"\s*\/?>/i,
    `<meta name="twitter:description" content="${page.description}"/>`
  );

  // Replace Canonical & OG/Twitter URL
  pageHtml = pageHtml.replace(
    /<link rel="canonical" href=".*?"\/?>/i,
    `<link rel="canonical" href="${page.canonical}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta property="og:url" content=".*?"\/?>/i,
    `<meta property="og:url" content="${page.canonical}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta name="twitter:url" content=".*?"\/?>/i,
    `<meta name="twitter:url" content="${page.canonical}"/>`
  );


  const alternateLinks = [
    `<link rel="alternate" hreflang="x-default" href="${page.canonical}"/>`,
    ...LANGUAGES.map(lang => `<link rel="alternate" hreflang="${lang}" href="${page.canonical}${lang === 'en' ? '' : '?lang=' + lang}"/>`),
  ].join('');

  if (page.route === 'privacy') {
    const localizedDir = path.join(pageDir, 'locales');
    fs.mkdirSync(localizedDir, { recursive: true });
    for (const lang of LANGUAGES) {
      const canonical = page.canonical + (lang === 'en' ? '' : '?lang=' + lang);
      fs.writeFileSync(path.join(localizedDir, lang + '.html'),
        localizedPrivacyHtml(templateHtml, lang, canonical, alternateLinks), 'utf8');
      console.log('Generated: privacy/_localized/' + lang + '.html');
    }
    pageHtml = localizedPrivacyHtml(templateHtml, 'en', page.canonical, alternateLinks);
  } else {
    pageHtml = pageHtml.replace('</head>', alternateLinks + '</head>');
    const localeBootstrap = `<script>
      (function () {
        var supported = ['en', 'fr', 'de', 'es', 'it'];
        var params = new URLSearchParams(window.location.search);
        var lang = (params.get('lang') || 'en').toLowerCase();
        if (!supported.includes(lang)) lang = 'en';
        document.documentElement.setAttribute('lang', lang);
        var path = window.location.pathname;
        if (path !== '/' && !path.endsWith('/')) path += '/';
        var canonical = document.querySelector('link[rel="canonical"]');
        if (canonical) canonical.setAttribute('href', 'https://thehifly.com' + path + (lang === 'en' ? '' : '?lang=' + lang));
      })();
    </script>`;
    pageHtml = pageHtml.replace('</head>', localeBootstrap + '</head>');
    pageHtml = pageHtml.replace('<div id="root"></div>', '<div id="root">' + page.contentHtml + '</div>');
  }

  const destFile = path.join(pageDir, 'index.html');
  fs.writeFileSync(destFile, pageHtml, 'utf8');
  console.log(`Generated: ${page.route}/index.html with dedicated SEO metadata and prerendered source`);
}

console.log('SSG prerender completed successfully.');
