import { translations } from "./translations";

describe("Language and Sitemap configuration", () => {
  const SUPPORTED_LANGUAGES = ["en", "fr", "de", "es", "it"];

  test("all supported languages are defined in translations", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(translations[lang]).toBeDefined();
      expect(translations[lang].nav).toBeDefined();
      expect(translations[lang].nav.features).toBeDefined();
      expect(translations[lang].nav.pricing).toBeDefined();
      expect(translations[lang].nav.support).toBeDefined();
    }
  });

  test("query parameter URL extraction logic parses supported languages", () => {
    const parseLangFromUrl = (urlStr) => {
      try {
        const url = new URL(urlStr);
        const searchParams = new URLSearchParams(url.search);
        const urlLang = searchParams.get("lang")?.toLowerCase();
        if (urlLang && SUPPORTED_LANGUAGES.includes(urlLang)) {
          return urlLang;
        }
      } catch (_) {
        // ignore
      }
      return "en";
    };

    expect(parseLangFromUrl("https://thehifly.com/?lang=fr")).toBe("fr");
    expect(parseLangFromUrl("https://thehifly.com/pricing?lang=de")).toBe("de");
    expect(parseLangFromUrl("https://thehifly.com/chart?lang=es")).toBe("es");
    expect(parseLangFromUrl("https://thehifly.com/support?lang=it")).toBe("it");
    expect(parseLangFromUrl("https://thehifly.com/?lang=unknown")).toBe("en");
    expect(parseLangFromUrl("https://thehifly.com/")).toBe("en");
  });
});
