const assert = require("node:assert/strict");
const { test } = require("node:test");
const { inspect, catalogDuplicateKeys } = require("./audit-localization.cjs");

test("finds JSX labels, conditional text and notifications but not keys, CSS or debug logs", () => {
  const jsx = `
    const el = <button className={enabled ? "primary" : "secondary"}
      data-testid={"button-" + key} aria-label="Save changes">
      {enabled ? "Save now" : t("label.wait")}
    </button>;
    toast.success(\`Saved \${count} alerts\`);
    console.warn("Internal diagnostic");
  `;
  assert.deepEqual(inspect("fixture.jsx", jsx).map(entry => entry.text), [
    "Save changes", "Save now", "Saved {…} alerts",
  ]);
});

test('finds duplicate catalog keys before JavaScript hides them', () => {
  const source = 'export const translations = { en: { pane: { add: "One", add: "Two" } }, fr: { pane: { add: "Autre" } } };';
  assert.deepEqual(catalogDuplicateKeys(source), [{ key: 'en.pane.add', line: 1 }]);
});
