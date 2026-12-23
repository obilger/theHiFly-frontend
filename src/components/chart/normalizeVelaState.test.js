jest.mock("@luxalgo/vela/plugin", () => ({ registerWidgetAction: jest.fn(), registerWidgetAttachment: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/ui", () => ({ Dialog: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/workspace", () => ({ VelaWorkspace: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/providers/binance", () => ({ BinanceProvider: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/providers/coinbase", () => ({ CoinbaseProvider: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela", () => ({ registerWidgetAction: jest.fn(() => jest.fn()) }), { virtual: true });
jest.mock("@luxalgo/vela-pinets", () => ({ PineEngine: class {} }), { virtual: true });
jest.mock("@/lib/format", () => ({ displaySymbol: (s) => s, fmtPrice: (p) => p }), { virtual: true });

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { VelaWorkspace } from "@luxalgo/vela/workspace";
import { MainChart, formatVelaSymbol, normalizeVelaState } from "./MainChart";

test.each([false, true])("hides unsupported session settings and keeps the Vela bottom bar (mobile=%s)", (isMobile) => {
  const previousActEnvironment = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  VelaWorkspace.mockReturnValue({ cells: () => [], on: jest.fn(), destroy: jest.fn() });

  try {
    act(() => {
      root.render(<MainChart isMobile={isMobile} symbol="AAPL" />);
    });

    const chartHost = container.querySelector('[data-testid="main-chart-container"]').firstElementChild;
    expect(VelaWorkspace).toHaveBeenCalledTimes(1);
    expect(chartHost.classList.contains("thehifly-vela-workspace")).toBe(true);
    // Vela uses this option to mount its mobile toolbar, including Chart settings.
    expect(VelaWorkspace).toHaveBeenCalledWith(
      chartHost,
      expect.objectContaining({ bottombar: true, settings: { hidden: ["trading-session"] } })
    );
  } finally {
    act(() => root.unmount());
    VelaWorkspace.mockReset();
    global.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  }
});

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


test("native restores alternate workspaces without requesting BTC or SNDK", async () => {
  const priorAct = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement("div");
  const root = createRoot(container);
  const loaded = [];
  let visibleSymbol;
  const pending = [];
  VelaWorkspace.mockImplementation((_host, options) => {
    visibleSymbol = options.symbol;
    const setSymbol = jest.fn((next) => {
      // The pinned Vela cell ignores a setSymbol that matches its current projection.
      if (next !== visibleSymbol) visibleSymbol = next;
    });
    return {
      cells: () => [{ setSymbol }],
      on: jest.fn(),
      destroy: jest.fn(),
      applyState: jest.fn((state) => {
        loaded.push(state);
        // Deliver the restored market after the immediate setSymbol call.
        pending.push(() => { visibleSymbol = state.charts[0].symbol; });
      }),
    };
  });

  const state = (symbol, provider, timeframe, natives) => ({
    version: 1,
    layout: "1",
    charts: [{ id: "c0", symbol, provider, timeframe, indicators: { manifest: [], natives } }],
  });
  const ema = state("SNDK", "yahoo", "60", ["ema"]);
  const volume = state("BTCUSDT", "binance", "15", ["volume"]);

  try {
    for (const [key, workspace, timeframe, indicator] of [
      ["ema", ema, "60", "ema"],
      ["volume", volume, "15", "volume"],
      ["ema", ema, "60", "ema"],
      // Same chart instance, e.g. saved state delivered after mounting.
      ["ema", volume, "15", "volume"],
    ]) {
      await act(async () => {
        root.render(
          <MainChart key={key} isMobile preserveSelectedSymbolOnRestore symbol="NOW" velaState={workspace} />
        );
      });
      const restoreCount = pending.length;
      expect(restoreCount).toBeGreaterThan(0);
      while (pending.length) pending.shift()();
      expect(visibleSymbol).toBe("yahoo:NOW");
      for (const restore of loaded.slice(-restoreCount)) {
        expect(restore.charts[0]).toMatchObject({
          symbol: "yahoo:NOW", provider: "yahoo", timeframe, indicators: { natives: [indicator] },
        });
      }
    }
    expect(ema.charts[0].symbol).toBe("SNDK");
    expect(volume.charts[0].symbol).toBe("BTCUSDT");
  } finally {
    act(() => root.unmount());
    VelaWorkspace.mockReset();
    global.IS_REACT_ACT_ENVIRONMENT = priorAct;
  }
});

test("native restore overrides the visible market only; web and saved data stay unchanged", () => {
  const raw = {
    charts: [
      { id: "c0", symbol: "SNDK", provider: "yahoo", timeframe: "60" },
      { id: "c1", symbol: "yahoo:AAPL", provider: "yahoo", timeframe: "15" },
    ],
  };
  const restored = normalizeVelaState(raw, "coinbase:ETH-USD", { preserveSelectedSymbolOnRestore: true });
  expect(restored.charts[0]).toEqual({
    id: "c0", symbol: "coinbase:ETH-USD", provider: "coinbase", timeframe: "60",
  });
  expect(restored.charts[1]).toEqual(raw.charts[1]);
  expect(normalizeVelaState(raw, "coinbase:ETH-USD").charts[0].symbol).toBe("yahoo:SNDK");
  expect(raw.charts[0].symbol).toBe("SNDK");
});
