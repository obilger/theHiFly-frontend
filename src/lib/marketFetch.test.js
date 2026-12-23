import { fetchMarket } from "./marketFetch";

jest.mock("@/lib/backendUrl", () => ({ BACKEND_URL: "https://api.example.test" }));

describe("market fetch credential boundary", () => {
  const preview = "synthetic-preview-for-test";
  let fetchSpy;

  beforeEach(() => {
    localStorage.removeItem("maintenance_bypass_token");
    fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({ ok: true });
  });
  afterEach(() => {
    localStorage.removeItem("maintenance_bypass_token");
    jest.restoreAllMocks();
  });

  test.each(["candles", "symbol-info", "calendar", "corporate-events"])(
    "forwards preview only to the configured API %s",
    async (endpoint) => {
      localStorage.setItem("maintenance_bypass_token", preview);
      await fetchMarket(`/api/market/${endpoint}?symbol=TEST`);
      expect(fetchSpy).toHaveBeenCalledWith(
        `https://api.example.test/api/market/${endpoint}?symbol=TEST`,
        { headers: { "X-Client-App": "thehifly-app", "X-Bypass-Token": preview },
          credentials: "include", redirect: "error", cache: "no-store" }
      );
    }
  );

  test.each(["https://third-party.test/api/market/candles", "//third-party.test/api/market/candles",
    "/api/market/../auth/me", "/api/market/candles/../../auth/me", "/api/user/workspaces"])(
    "rejects non-market targets %s without sending credentials",
    (path) => {
      localStorage.setItem("maintenance_bypass_token", preview);
      expect(() => fetchMarket(path)).toThrow(TypeError);
      expect(fetchSpy).not.toHaveBeenCalled();
    }
  );

  test("normal authenticated and guest requests keep the standard client signature without inventing a bypass", async () => {
    await fetchMarket("/api/market/candles?symbol=TEST");
    expect(fetchSpy).toHaveBeenCalledWith("https://api.example.test/api/market/candles?symbol=TEST",
      { headers: { "X-Client-App": "thehifly-app" }, credentials: "include", redirect: "error" });
  });

  test("removing the preview immediately removes the header on the next request", async () => {
    localStorage.setItem("maintenance_bypass_token", preview);
    await fetchMarket("/api/market/candles");
    localStorage.removeItem("maintenance_bypass_token");
    await fetchMarket("/api/market/candles");
    expect(fetchSpy.mock.calls[1][1].headers).toEqual({ "X-Client-App": "thehifly-app" });
  });

  test("storage failure still sends no bypass, preserving the server decision", async () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("disabled"); });
    await fetchMarket("/api/market/candles");
    expect(fetchSpy.mock.calls[0][1].headers).toEqual({ "X-Client-App": "thehifly-app" });
  });
});
