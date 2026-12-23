const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");

test("the built pricing HTML and metadata reflect the paywall's verified limits", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "thehifly-pricing-"));
  try {
    fs.mkdirSync(path.join(root, "build"));
    fs.mkdirSync(path.join(root, "scripts"));
    fs.copyFileSync(path.join(__dirname, "prerender-pages.js"), path.join(root, "scripts", "prerender-pages.js"));
    fs.copyFileSync(path.join(__dirname, "../public/index.html"), path.join(root, "build", "index.html"));
    const sourceLocales = path.join(__dirname, "../src/i18n/translations.js");
    fs.mkdirSync(path.join(root, "src", "i18n"), { recursive: true });
    fs.copyFileSync(sourceLocales, path.join(root, "src", "i18n", "translations.js"));
    const babelDirs = ["@babel/core", "@babel/plugin-transform-modules-commonjs"].map(
      dep => path.resolve(path.dirname(require.resolve(dep + "/package.json")), "../..")
    );
    execFileSync(process.execPath, [path.join(root, "scripts", "prerender-pages.js")], {
      stdio: "pipe",
      env: { ...process.env, NODE_PATH: [...babelDirs, process.env.NODE_PATH].filter(Boolean).join(path.delimiter) },
    });
    const output = fs.readFileSync(path.join(root, "build", "pricing", "index.html"), "utf8");
    const locales = fs.readFileSync(sourceLocales, "utf8");
    const english = JSON.parse(locales.match(/"benefit1": ("[^"\n]+")/)[1]);
    assert.ok(output.includes("Unlimited everything? You be the judge:"));
    assert.ok(output.includes("<li>Up to 50 workspaces</li><li>Up to 50 watchlists</li>"));
    assert.ok(output.includes("Built-in indicators: your screen sets the limit"));
    assert.ok(output.includes("Pine Script indicators (web only for now): arrange them to fit your screen (up to 25 scripts saved per workspace)"));
    for (const key of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      const row = output.split("\n").find(line => line.includes(key));
      assert.ok(row?.includes(english), key);
    }
    assert.doesNotMatch(output.split(english).join("").replace("Unlimited everything? You be the judge:", ""), /unlimited|real[ -]time|extended (?:trading sessions|hours)/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
