import { translations } from "./translations";

const languages = ["en", "fr", "de", "es", "it"];

function flatten(value, prefix = "", result = new Map()) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix + key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      flatten(child, path + ".", result);
    } else {
      result.set(path, child);
    }
  }
  return result;
}

const valid = value => typeof value === "string" && value.trim().length > 0;
const params = value => [...new Set(value.match(/\{\w+\}/g) || [])].sort().join(",");

function catalogIssues(catalogs) {
  const reference = flatten(catalogs.en);
  const issues = [];
  for (const [key, value] of reference) {
    if (!valid(value)) issues.push("en:invalid:" + key);
  }
  for (const lang of languages.filter(lang => lang !== "en")) {
    const actual = flatten(catalogs[lang]);
    for (const [key, value] of reference) {
      if (!actual.has(key)) issues.push(lang + ":missing:" + key);
      else if (!valid(actual.get(key))) issues.push(lang + ":invalid:" + key);
      else if (valid(value) && params(value) !== params(actual.get(key))) {
        issues.push(lang + ":params:" + key);
      }
    }
    for (const key of actual.keys()) {
      if (!reference.has(key)) issues.push(lang + ":extra:" + key);
    }
  }
  return issues.sort();
}

test("all supported catalogs exist and no unexpected locale is present", () => {
  expect(Object.keys(translations).sort()).toEqual([...languages].sort());
});

test("all catalogs have matching keys and interpolation parameters", () => {
  expect(catalogIssues(translations)).toEqual([]);
});

test("catalog checker detects missing, extra, empty and mismatched parameters", () => {
  const en = { title: "Hello {name}", label: "Label", empty: "Text" };
  const fixture = Object.fromEntries(languages.map(lang => [lang, en]));
  fixture.fr = { title: "Bonjour {other}", empty: "", extra: "Extra" };
  expect(catalogIssues(fixture)).toEqual([
    "fr:extra:extra", "fr:invalid:empty", "fr:missing:label", "fr:params:title",
  ]);
});

test.each([
  ["en", "email address", "technical partners", "do not sell", "may be delayed"],
  ["fr", "adresse e-mail", "partenaires techniques", "ne vendons", "peuvent être différées"],
  ["de", "E-Mail-Adresse", "technische Partner", "verkaufen oder vermieten keine", "verzögert sein"],
  ["es", "correo electrónico", "socios técnicos", "No vendemos", "pueden estar diferidos"],
  ["it", "indirizzo e-mail", "partner tecnici", "Non vendiamo", "possono essere differiti"],
])("privacy and terms disclose account email and technical partners in %s", (lang, email, partners, noSale, delayed) => {
  const page = translations[lang].landing;
  expect(page.privacySec1AccountDesc).toContain(email);
  expect(page.privacySec2Desc).toContain(partners);
  expect(page.privacySec2Desc).toContain(noSale);
  for (const provider of ["Cloudflare", "IONOS", "MongoDB Atlas", "Google", "Resend", "RevenueCat", "Stripe", "Apple"]) {
    expect(page.privacySec2Desc).toContain(provider);
  }
  expect(page.privacyRetentionDesc).not.toMatch(/\d/);
  expect(page.privacyRightsDesc).toContain("cnil.fr");
  expect(page.termsSec1Notice2).toContain(delayed);
});
