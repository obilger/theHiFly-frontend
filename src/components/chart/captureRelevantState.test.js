jest.mock("@luxalgo/vela/plugin", () => ({ registerWidgetAction: jest.fn(), registerWidgetAttachment: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/ui", () => ({ Dialog: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/workspace", () => ({ VelaWorkspace: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/providers/binance", () => ({ BinanceProvider: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela/providers/coinbase", () => ({ CoinbaseProvider: jest.fn() }), { virtual: true });
jest.mock("@luxalgo/vela", () => ({ registerWidgetAction: jest.fn(() => jest.fn()) }), { virtual: true });
jest.mock("@luxalgo/vela-pinets", () => ({ PineEngine: class {} }), { virtual: true });
jest.mock("@/lib/format", () => ({ displaySymbol: (s) => s, fmtPrice: (p) => p }), { virtual: true });

import { captureRelevantState } from "./MainChart";

describe("captureRelevantState workspace dirty detection", () => {
  const createMockWorkspace = (overrideWsState = {}, overrideCellDehydrated = {}) => ({
    getState: () => ({
      timeframeFavorites: ["1D", "1W"],
      favorites: [],
      trackSizes: {},
      charts: [
        {
          timeframe: "D",
          rendererConfig: { logScale: false, scaleMode: "auto" },
        },
      ],
      ...overrideWsState,
    }),
    cells: [
      {
        dehydrate: () => ({
          timeframe: "D",
          rendererConfig: { logScale: false, scaleMode: "auto" },
          drawings: [],
          indicators: [],
          priceStyle: 0,
          ...overrideCellDehydrated,
        }),
      },
    ],
  });

  test("returns identical string when workspace state is unchanged", () => {
    const ws1 = createMockWorkspace();
    const ws2 = createMockWorkspace();

    const state1 = captureRelevantState(ws1, "", null, null);
    const state2 = captureRelevantState(ws2, "", null, null);

    expect(state1).toEqual(state2);
  });

  test("detects change when timeframeFavorites change", () => {
    const baseline = createMockWorkspace();
    const modified = createMockWorkspace({ timeframeFavorites: ["1D", "1W", "1h"] });

    const baselineState = captureRelevantState(baseline, "", null, null);
    const modifiedState = captureRelevantState(modified, "", null, null);

    expect(baselineState).not.toEqual(modifiedState);
  });

  test("detects change when timeframe changes", () => {
    const baseline = createMockWorkspace();
    const modified = createMockWorkspace({}, { timeframe: "60" });

    const baselineState = captureRelevantState(baseline, "", null, null);
    const modifiedState = captureRelevantState(modified, "", null, null);

    expect(baselineState).not.toEqual(modifiedState);
  });

  test("detects change when scale mode is changed to logarithmic", () => {
    const baseline = createMockWorkspace();
    const modified = createMockWorkspace(
      {},
      { rendererConfig: { logScale: true, scaleMode: "auto" } }
    );

    const baselineState = captureRelevantState(baseline, "", null, null);
    const modifiedState = captureRelevantState(modified, "", null, null);

    expect(baselineState).not.toEqual(modifiedState);
  });

  test("detects change when autofit / scaleMode is changed", () => {
    const baseline = createMockWorkspace();
    const modified = createMockWorkspace(
      {},
      { rendererConfig: { logScale: false, scaleMode: "fit" } }
    );

    const baselineState = captureRelevantState(baseline, "", null, null);
    const modifiedState = captureRelevantState(modified, "", null, null);

    expect(baselineState).not.toEqual(modifiedState);
  });
});
