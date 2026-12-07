import { translations } from "./translations";

const languages = ["en", "fr", "de", "es", "it"];
const historical = ["de", "es", "it"].flatMap(lang => [
  ...["subscription.expires", "subscription.savings"].map(key => lang + ":params:" + key),
  ...["auth.pseudoLengthError", "auth.pseudoFormatError", "auth.pseudoTaken",
    "auth.pseudoSave", "auth.pseudoCancel", "auth.pseudoEdit",
    "workspaces.noWorkspaces", "workspaces.default", "workspaces.lastModified"]
    .map(key => lang + ":extra:" + key),
]).sort();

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

test("catalogs introduce no new defects and resolved exceptions are removed", () => {
  expect(catalogIssues(translations)).toEqual(historical);
});

test("catalog checker detects missing, extra, empty and mismatched parameters", () => {
  const en = { title: "Hello {name}", label: "Label", empty: "Text" };
  const fixture = Object.fromEntries(languages.map(lang => [lang, en]));
  fixture.fr = { title: "Bonjour {other}", empty: "", extra: "Extra" };
  expect(catalogIssues(fixture)).toEqual([
    "fr:extra:extra", "fr:invalid:empty", "fr:missing:label", "fr:params:title",
  ]);
});
