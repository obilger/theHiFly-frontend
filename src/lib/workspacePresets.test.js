import { createGuestWorkspace, createGuestWorkspaces, createPresetState, nativeWorkspaceIndicatorNames, STANDARD_INDICATORS, WORKSPACE_PRESETS } from "./workspacePresets";
import { translations } from "@/i18n/translations";

test("nine distinct native templates use documented catalog types and have five locales", () => {
  expect(WORKSPACE_PRESETS).toHaveLength(9);
  expect(new Set(WORKSPACE_PRESETS.map(({ id }) => id)).size).toBe(9);
  const known = new Set(STANDARD_INDICATORS.map(([type]) => type));
  expect(known.size).toBe(STANDARD_INDICATORS.length);
  for (const { id } of WORKSPACE_PRESETS) {
    const state = createPresetState(id, "yahoo:AAPL");
    expect(state.charts[0].symbol).toBe("yahoo:AAPL");
    expect(state.charts[0].indicators.manifest).toEqual([]);
    expect(state.charts[0].indicators.natives.every((entry) => known.has(typeof entry === "string" ? entry : entry.type))).toBe(true);
    for (const lang of ["en", "fr", "de", "es", "it"]) {
      expect(translations[lang].workspacePresets[id]).toBeTruthy();
      expect(translations[lang].workspacePresets[`${id}Description`]).toBeTruthy();
    }
  }
});

test("copies do not mutate a template, and repeated EMA instances retain independent settings", () => {
  const state = createPresetState("trendFollowing", "coinbase:BTC-USD");
  expect(nativeWorkspaceIndicatorNames({ vela_state: state }).slice(0, 3)).toEqual(["EMA 20", "EMA 50", "EMA 200"]);
  state.charts[0].indicators.natives[0].inputs.length = 5;
  expect(createPresetState("trendFollowing", "yahoo:SPY").charts[0].indicators.natives[0].inputs.length).toBe(20);
  expect(() => createPresetState("unknown", "yahoo:SPY")).toThrow();
  expect(nativeWorkspaceIndicatorNames({})).toBeNull();
});

test("guest workspaces are public native copies and preserve the selected market", () => {
  const list = createGuestWorkspaces();
  expect(list).toHaveLength(9);
  expect(list[0].id).toBe("guest-preset-essential");
  expect(createGuestWorkspace("an-account-workspace")).toBeNull();
  for (const ws of list) {
    const fresh = createGuestWorkspace(ws.id, "coinbase:ETH-USD");
    expect(fresh.vela_state.charts[0].symbol).toBe("coinbase:ETH-USD");
    expect(fresh.vela_state.charts[0].indicators.manifest).toEqual([]);
    expect(fresh.active_pinescript).toBe("");
    expect(fresh.pinescripts).toEqual([]);
  }
  list[0].vela_state.charts[0].indicators.natives[0].inputs.length = 5;
  expect(createGuestWorkspaces()[0].vela_state.charts[0].indicators.natives[0].inputs.length).toBe(50);
});
