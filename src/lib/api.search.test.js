import axios from "axios";
import { searchSymbols } from "./api";

jest.mock("axios", () => ({ get: jest.fn() }));
jest.mock("@/lib/backendUrl", () => ({ BACKEND_URL: "https://example.invalid" }));

describe("searchSymbols", () => {
  beforeEach(() => {
    axios.get.mockReset().mockResolvedValue({ data: { results: [] } });
  });

  it.each(["fr", "de", "es", "it"])("sends the selected %s locale in a safelisted header", async (lang) => {
    await searchSymbols("PUB", lang);
    expect(axios.get).toHaveBeenCalledWith("https://example.invalid/api/market/search", {
      params: { q: "PUB" }, headers: { "Accept-Language": lang },
    });
  });

  it.each([undefined, "en", "invalid"])("keeps the browser preferences when locale is %s", async (lang) => {
    await searchSymbols("PUB", lang);
    expect(axios.get).toHaveBeenCalledWith("https://example.invalid/api/market/search", { params: { q: "PUB" } });
  });
});
