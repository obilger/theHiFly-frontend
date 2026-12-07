import axios from "axios";
import { fetchQuotes } from "@/lib/api";
import "./useAuth";

// Use the browser distribution with an in-memory adapter to exercise real Axios
// configuration and interceptors without issuing HTTP requests.
jest.mock("axios", () => jest.requireActual("axios/dist/browser/axios.cjs"));

const response = (config, status, data) => ({ config, status, data, headers: {} });

const unauthorized = (config) =>
  new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, response(config, 401));

describe("Axios browser authentication interceptors", () => {
  const originalAdapter = axios.defaults.adapter;
  let adapter;

  beforeEach(() => {
    localStorage.setItem("auth_access_token", "initial-test-token");
    adapter = jest.fn();
    axios.defaults.adapter = adapter;
  });

  afterEach(() => {
    axios.defaults.adapter = originalAdapter;
    localStorage.clear();
  });

  test("refreshes with cookies and retries the market request with the new token", async () => {
    const quotes = [{ symbol: "AAPL" }];
    adapter
      .mockImplementationOnce(async (config) => { throw unauthorized(config); })
      .mockImplementationOnce(async (config) =>
        response(config, 200, { access_token: "renewed-test-token" }))
      .mockImplementationOnce(async (config) => response(config, 200, { quotes }));

    await expect(fetchQuotes(["AAPL", "MSFT"])).resolves.toEqual(quotes);
    expect(adapter).toHaveBeenCalledTimes(3);
    const [[first], [refresh], [retry]] = adapter.mock.calls;
    expect(first.url).toMatch(/\/api\/market\/quotes$/);
    expect(first.params).toEqual({ symbols: "AAPL,MSFT" });
    expect(first.headers.get("X-Client-App")).toBe("thehifly-app");
    expect(refresh.url).toMatch(/\/api\/auth\/refresh$/);
    expect(refresh.method).toBe("post");
    expect(refresh.withCredentials).toBe(true);
    expect(refresh.headers.has("Authorization")).toBe(false);
    expect(retry.url).toBe(first.url);
    expect(retry.params).toEqual(first.params);
    expect(retry.headers.get("Authorization")).toBe("Bearer renewed-test-token");
    expect(localStorage.getItem("auth_access_token")).toBe("renewed-test-token");
  });

  test("propagates a rejected login without attempting a refresh", async () => {
    adapter.mockImplementationOnce(async (config) => { throw unauthorized(config); });

    await expect(axios.post("/api/auth/login", {})).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  test("preserves network errors for callers without attempting a refresh", async () => {
    const error = new axios.AxiosError("Network Error", "ERR_NETWORK");
    adapter.mockRejectedValueOnce(error);

    await expect(fetchQuotes(["AAPL"])).rejects.toBe(error);
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
