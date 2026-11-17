const fs = require('fs');
const path = require('path');

const BUILD_DIR = path.join(__dirname, '../build');
const TEMPLATE_HTML_PATH = path.join(BUILD_DIR, 'index.html');

if (!fs.existsSync(TEMPLATE_HTML_PATH)) {
  console.log('Build index.html not found, skipping SSG prerender.');
  process.exit(0);
}

const templateHtml = fs.readFileSync(TEMPLATE_HTML_PATH, 'utf8');

// Dedicated metadata & prerendered content for each public multi-page route
const PAGES_CONFIG = [
  {
    route: 'pricing',
    title: 'theHiFly — Pro Pricing & Plans',
    description: 'Explore theHiFly Pro subscription plans. Unlock unlimited institutional-grade charts, custom PineScript indicators, real-time quotes, and price alerts with a 30-day money-back guarantee.',
    canonical: 'https://thehifly.com/pricing/',
    contentHtml: `
      <div class="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white text-center">theHiFly Pro Plans & Pricing</h1>
        <p class="text-sm sm:text-base text-gray-400 text-center max-w-2xl mx-auto mt-4">Simple, transparent pricing. Everything unlimited. Cancel anytime.</p>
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
    description: 'Read theHiFly Privacy Policy. Transparent data handling, European GDPR compliance, and permanent data deletion guarantees.',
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
          <p>theHiFly is an informational financial analysis tool and charting software. None of the charts, PineScript indicators, news feeds, or economic calendar alerts constitute financial, investment, or legal advice.</p>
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
    /<meta name="description" content=".*?"\/?>/i,
    `<meta name="description" content="${page.description}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta property="og:description" content=".*?"\/?>/i,
    `<meta property="og:description" content="${page.description}"/>`
  );
  pageHtml = pageHtml.replace(
    /<meta name="twitter:description" content=".*?"\/?>/i,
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

  // Add reciprocal language alternates to the initial HTML response.
  const alternateLinks = [
    `<link rel="alternate" hreflang="x-default" href="${page.canonical}"/>`,
    ...['en', 'fr', 'de', 'es', 'it'].map((lang) =>
      `<link rel="alternate" hreflang="${lang}" href="${page.canonical}${lang === 'en' ? '' : `?lang=${lang}`}"/>`
    ),
  ].join('');
  pageHtml = pageHtml.replace('</head>', `${alternateLinks}</head>`);

  // Resolve the requested locale before the React application hydrates.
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
  pageHtml = pageHtml.replace('</head>', `${localeBootstrap}</head>`);

  // Inject prerendered content into <div id="root"></div> for direct crawler visibility.
  const prerenderedContainer = `<div id="root">${page.contentHtml}</div>`;
  pageHtml = pageHtml.replace('<div id="root"></div>', prerenderedContainer);

  const destFile = path.join(pageDir, 'index.html');
  fs.writeFileSync(destFile, pageHtml, 'utf8');
  console.log(`Generated: ${page.route}/index.html with dedicated SEO metadata and prerendered source`);
}

console.log('SSG prerender completed successfully.');
