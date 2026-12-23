const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../craco.config.js"), "utf8");

function loadConfig(env, files = []) {
  let loads = 0;
  const module = { exports: {} };
  const requireStub = (name) => {
    if (name === "fs") return { existsSync: (file) => files.includes(path.basename(file)) };
    if (name === "path") return path;
    if (name === "react-scripts/config/env") {
      loads += 1;
      return {};
    }
    throw new Error("Unexpected module: " + name);
  };
  vm.runInNewContext(source, {
    require: requireStub,
    module,
    __dirname: path.join(__dirname, ".."),
    process: { env },
    URL,
  });
  assert.equal(loads, 1, "CRA environment loader must run once");
  return module.exports;
}

const cloud = { NODE_ENV: "production", CF_PAGES: "1",
  REACT_APP_BACKEND_URL: "https://api.example.invalid" };

test("Cloudflare builds from injected variables without a dotenv file", () => {
  assert.ok(loadConfig(cloud).webpack);
});
test("Cloudflare rejects missing or invalid explicit HTTPS API origins", () => {
  for (const value of [undefined, "", "http://api.example.invalid",
    "https://user:pass@api.example.invalid", "https://api.example.invalid/api",
    "https://api.example.invalid?x=1", "https://api.example.invalid/#fragment"]) {
    assert.throws(() => loadConfig({ ...cloud, REACT_APP_BACKEND_URL: value }),
      /Cloudflare Pages requires REACT_APP_BACKEND_URL/);
  }
});
test("Cloudflare rejects dotenv files and legacy overrides", () => {
  assert.throws(() => loadConfig(cloud, [".env.production"]), /Cloudflare Pages.*dotenv/);
  for (const file of [".env", ".env.local", ".env.production.local"]) {
    assert.throws(() => loadConfig(cloud, [file]), /Unsupported dotenv override/);
  }
});
test("standalone production still requires its selected local file", () => {
  assert.throws(() => loadConfig({ NODE_ENV: "production" }), /Missing frontend\/.env.production/);
  assert.throws(() => loadConfig({ ...cloud, CF_PAGES: "0" }), /Missing frontend\/.env.production/);
  assert.ok(loadConfig({ NODE_ENV: "production" }, [".env.production"]).webpack);
});
test("development still requires its selected local file even if CF_PAGES is set", () => {
  assert.throws(() => loadConfig({ NODE_ENV: "development", CF_PAGES: "1" }),
    /Missing frontend\/.env.development/);
  assert.ok(loadConfig({ NODE_ENV: "development" }, [".env.development"]).webpack);
  assert.throws(() => loadConfig({ NODE_ENV: "development" },
    [".env.development", ".env.development.local"]), /Unsupported dotenv override/);
});
