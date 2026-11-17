jest.mock("@luxalgo/vela/plugin", () => ({ registerWidgetAction: jest.fn(), registerWidgetAttachment: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/ui", () => ({ Dialog: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/workspace", () => ({ VelaWorkspace: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/providers/binance", () => ({ BinanceProvider: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/providers/coinbase", () => ({ CoinbaseProvider: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela", () => ({ registerWidgetAction: jest.fn(() => jest.fn()) }), { virtual: true });
jest.mock("@luxalgo/vela-pinets", () => ({ PineEngine: class {} }), { virtual: true });
jest.mock("@/lib/format", () => ({ displaySymbol: (s) => s, fmtPrice: (p) => p }), { virtual: true });

import { formatVelaSymbol, normalizeVelaState } from "./MainChart";

describe("formatVelaSymbol and normalizeVelaState", () => {
  describe("formatVelaSymbol", () => {
    test("handles valid symbol with or without provider prefix", () => {
      expect(formatVelaSymbol("BTC-USD")).toBe("yahoo:BTC-USD");
      expect(formatVelaSymbol("binance:BTCUSDT")).toBe("binance:BTCUSDT");
      expect(formatVelaSymbol("yahoo:AAPL")).toBe("yahoo:AAPL");
    });

    test("handles empty or missing symbols with safe default", () => {
      expect(formatVelaSymbol("")).toBe("yahoo:BTC-USD");
      expect(formatVelaSymbol(null)).toBe("yahoo:BTC-USD");
      expect(formatVelaSymbol(undefined)).toBe("yahoo:BTC-USD");
      expect(formatVelaSymbol("   ")).toBe("yahoo:BTC-USD");
    });
  });

  describe("normalizeVelaState", () => {
    test("injects target symbol when chart entry has missing or empty symbol", () => {
      const rawState = {
        version: 1,
        layout: "single",
        charts: [
          {
            id: "c0",
            timeframe: "60",
            indicators: { manifest: [], natives: ["volume"] },
          },
        ],
      };

      const normalized = normalizeVelaState(rawState, "ETH-USD");
      expect(normalized.charts[0].symbol).toBe("yahoo:ETH-USD");
    });

    test("preserves existing symbol when present and non-empty", () => {
      const rawState = {
        version: 1,
        layout: "single",
        charts: [
          {
            id: "c0",
            symbol: "binance:ETHUSDT",
            timeframe: "60",
          },
        ],
      };

      const normalized = normalizeVelaState(rawState, "BTC-USD");
      expect(normalized.charts[0].symbol).toBe("binance:ETHUSDT");
    });

    test("replaces empty symbol string in chart with target symbol", () => {
      const rawState = {
        version: 1,
        layout: "single",
        charts: [
          {
            id: "c0",
            symbol: "",
            timeframe: "60",
          },
        ],
      };

      const normalized = normalizeVelaState(rawState, "SOL-USD");
      expect(normalized.charts[0].symbol).toBe("yahoo:SOL-USD");
    });

    test("handles null or non-object state gracefully", () => {
      expect(normalizeVelaState(null, "BTC-USD")).toBeNull();
      expect(normalizeVelaState(undefined, "BTC-USD")).toBeUndefined();
    });
  });
});
