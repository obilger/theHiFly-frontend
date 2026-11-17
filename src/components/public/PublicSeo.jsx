import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "@/i18n/LanguageContext";

const BASE_URL = "https://thehifly.com";
const LANGUAGES = ["en", "fr", "de", "es", "it"];

const PAGE_METADATA = {
  "/": {
    title: "landing.heroTitlePrefix",
    description: "landing.heroSubtitle",
    titlePrefix: "theHiFly",
  },
  "/pricing": {
    title: "landing.pricingTitle",
    description: "landing.pricingSubtitle",
  },
  "/support": {
    title: "landing.helpdeskTitle",
    description: "landing.helpdeskSubtitle",
  },
  "/privacy": {
    title: "landing.privacyHeader",
    description: "landing.privacyIntro",
  },
  "/terms": {
    title: "landing.termsHeader",
    description: "landing.termsIntro",
  },
  "/legal": {
    title: "landing.legalHeader",
    description: "landing.legalIntro",
  },
};

function ensureMeta(selector, value) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    const [key, expected] = selector.match(/\[(name|property)="([^"]+)"\]/).slice(1);
    element.setAttribute(key, expected);
    document.head.appendChild(element);
  }
  element.setAttribute("content", value);
}

function ensureLink(rel, hrefLang, href) {
  const selector = hrefLang
    ? `link[rel="${rel}"][hreflang="${hrefLang}"]`
    : `link[rel="${rel}"]`;
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", rel);
    if (hrefLang) element.setAttribute("hreflang", hrefLang);
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

function truncateDescription(value) {
  const normalized = String(value || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= 160) return normalized;
  return `${normalized.slice(0, 157).replace(/\s+\S*$/, "")}...`;
}

export default function PublicSeo() {
  const { pathname } = useLocation();
  const { t, lang } = useTranslation();

  useEffect(() => {
    const routePath = pathname === "/marketing" || pathname === "/marketing/" ? "/" : pathname;
    const normalizedPath = routePath === "/" ? "/" : `/${routePath.replace(/^\/+|\/+$/g, "")}`;
    const page = PAGE_METADATA[normalizedPath];
    if (!page) return;

    const translatedTitle = t(page.title);
    const title = page.titlePrefix
      ? `${page.titlePrefix} — ${translatedTitle}`
      : `theHiFly — ${translatedTitle}`;
    const description = truncateDescription(t(page.description));
    const canonicalPath = normalizedPath === "/" ? "/" : `${normalizedPath}/`;
    const canonicalUrl = `${BASE_URL}${canonicalPath}${lang === "en" ? "" : `?lang=${encodeURIComponent(lang)}`}`;

    document.documentElement.setAttribute("lang", LANGUAGES.includes(lang) ? lang : "en");
    document.title = title;

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", canonicalUrl);

    ensureMeta('meta[name="title"]', title);
    ensureMeta('meta[name="description"]', description);
    ensureMeta('meta[property="og:title"]', title);
    ensureMeta('meta[property="og:description"]', description);
    ensureMeta('meta[property="og:url"]', canonicalUrl);
    ensureMeta('meta[name="twitter:title"]', title);
    ensureMeta('meta[name="twitter:description"]', description);
    ensureMeta('meta[name="twitter:url"]', canonicalUrl);

    ensureLink("alternate", "x-default", `${BASE_URL}${canonicalPath}`);
    LANGUAGES.forEach((language) => {
      const href = `${BASE_URL}${canonicalPath}${language === "en" ? "" : `?lang=${language}`}`;
      ensureLink("alternate", language, href);
    });
  }, [pathname, lang, t]);

  return null;
}
