import { createBrowserCredentialPolicy, userWithoutCredentials } from "./browserCredentialPolicy";

function syntheticStorage() {
  const values = new Map();
  return {
    setItem: (key, value) => values.set(key, value),
    getItem: (key) => values.get(key) ?? null,
    removeItem: (key) => values.delete(key),
  };
}

test("browser policy ignores and cleans historical bearer keys, without writing new ones", () => {
  const storage = syntheticStorage();
  storage.setItem("auth_access_token", "obsolete");
  storage.setItem("auth_token", "legacy");
  storage.setItem("app-language", "fr");
  const browser = createBrowserCredentialPolicy(storage, () => false);
  expect(browser.readNativeAccessToken()).toBeNull();
  browser.clearLegacyBrowserTokens();
  expect(browser.acceptAccessToken("renewed")).toBeNull();
  expect(storage.getItem("auth_access_token")).toBeNull();
  expect(storage.getItem("auth_token")).toBeNull();
  expect(storage.getItem("app-language")).toBe("fr");
});

test("native compatibility policy is unchanged", () => {
  const storage = syntheticStorage();
  storage.setItem("auth_token", "native-old");
  const native = createBrowserCredentialPolicy(storage, () => true);
  native.clearLegacyBrowserTokens();
  expect(native.readNativeAccessToken()).toBe("native-old");
  expect(native.acceptAccessToken("native-renewed")).toBe("native-renewed");
  expect(native.readNativeAccessToken()).toBe("native-renewed");
  native.clear();
  expect(native.readNativeAccessToken()).toBeNull();
});

test("credentials are not exposed as profile fields", () => {
  expect(userWithoutCredentials({
    user_id: "fixture", access_token: "a", refresh_token: "b", session_token: "c",
  })).toEqual({ user_id: "fixture" });
});
