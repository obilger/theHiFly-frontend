// Official Vela 0.8.3 picker names (including the layer-backed Volume and VPVR).
// Keep this catalog aligned with the pinned Vela dependency; names match the picker.
export const STANDARD_INDICATORS = [
  [
    "volume",
    "Volume"
  ],
  [
    "vpvr",
    "Visible Range Volume Profile"
  ],
  [
    "moving-average",
    "Moving Average"
  ],
  [
    "rma",
    "Smoothed Moving Average"
  ],
  [
    "zlema",
    "Zero-Lag Exponential Moving Average"
  ],
  [
    "vidya",
    "Variable Index Dynamic Average"
  ],
  [
    "ma-envelope",
    "Moving Average Envelope"
  ],
  [
    "linear-regression",
    "Linear Regression Curve"
  ],
  [
    "bollinger-bands",
    "Bollinger Bands"
  ],
  [
    "percent-b",
    "Bollinger Bands %B"
  ],
  [
    "bandwidth",
    "Bollinger Bands Width"
  ],
  [
    "keltner-channels",
    "Keltner Channels"
  ],
  [
    "donchian-channels",
    "Donchian Channels"
  ],
  [
    "chandelier-exit",
    "Chandelier Exit"
  ],
  [
    "chande-kroll-stop",
    "Chande Kroll Stop"
  ],
  [
    "supertrend",
    "SuperTrend"
  ],
  [
    "williams-alligator",
    "Williams Alligator"
  ],
  [
    "gator-oscillator",
    "Gator Oscillator"
  ],
  [
    "rsi",
    "Relative Strength Index"
  ],
  [
    "stochastic",
    "Stochastic"
  ],
  [
    "stochastic-rsi",
    "Stochastic RSI"
  ],
  [
    "macd",
    "MACD"
  ],
  [
    "ppo",
    "Percentage Price Oscillator"
  ],
  [
    "awesome-oscillator",
    "Awesome Oscillator"
  ],
  [
    "commodity-channel-index",
    "Commodity Channel Index"
  ],
  [
    "williams-percent-r",
    "Williams %R"
  ],
  [
    "chande-momentum-oscillator",
    "Chande Momentum Oscillator"
  ],
  [
    "connors-rsi",
    "Connors RSI"
  ],
  [
    "fisher-transform",
    "Fisher Transform"
  ],
  [
    "trix",
    "TRIX"
  ],
  [
    "true-strength-index",
    "True Strength Index"
  ],
  [
    "smi-ergodic",
    "SMI Ergodic Oscillator"
  ],
  [
    "schaff-trend-cycle",
    "Schaff Trend Cycle"
  ],
  [
    "know-sure-thing",
    "Know Sure Thing"
  ],
  [
    "coppock-curve",
    "Coppock Curve"
  ],
  [
    "detrended-price-oscillator",
    "Detrended Price Oscillator"
  ],
  [
    "rate-of-change",
    "Rate of Change"
  ],
  [
    "ultimate-oscillator",
    "Ultimate Oscillator"
  ],
  [
    "relative-vigor-index",
    "Relative Vigor Index"
  ],
  [
    "relative-volatility-index",
    "Relative Volatility Index"
  ],
  [
    "balance-of-power",
    "Balance of Power"
  ],
  [
    "elder-ray",
    "Elder Ray"
  ],
  [
    "ttm-squeeze",
    "TTM Squeeze"
  ],
  [
    "aroon",
    "Aroon"
  ],
  [
    "average-directional-index",
    "Average Directional Index"
  ],
  [
    "vortex-indicator",
    "Vortex Indicator"
  ],
  [
    "average-true-range",
    "Average True Range"
  ],
  [
    "historical-volatility",
    "Historical Volatility"
  ],
  [
    "chaikin-volatility",
    "Chaikin Volatility"
  ],
  [
    "mass-index",
    "Mass Index"
  ],
  [
    "standard-deviation",
    "Standard Deviation"
  ],
  [
    "ulcer-index",
    "Ulcer Index"
  ],
  [
    "choppiness-index",
    "Choppiness Index"
  ],
  [
    "on-balance-volume",
    "On Balance Volume"
  ],
  [
    "accumulation-distribution",
    "Accumulation / Distribution"
  ],
  [
    "chaikin-money-flow",
    "Chaikin Money Flow"
  ],
  [
    "chaikin-oscillator",
    "Chaikin Oscillator"
  ],
  [
    "ease-of-movement",
    "Ease of Movement"
  ],
  [
    "force-index",
    "Force Index"
  ],
  [
    "klinger-oscillator",
    "Klinger Oscillator"
  ],
  [
    "money-flow-index",
    "Money Flow Index"
  ],
  [
    "negative-volume-index",
    "Negative Volume Index"
  ],
  [
    "positive-volume-index",
    "Positive Volume Index"
  ],
  [
    "price-volume-trend",
    "Price Volume Trend"
  ],
  [
    "volume-oscillator",
    "Volume Oscillator"
  ],
  [
    "pvo",
    "Percentage Volume Oscillator"
  ],
  [
    "volume-flow-indicator",
    "Volume Flow Indicator"
  ],
  [
    "intraday-intensity",
    "Intraday Intensity"
  ],
  [
    "parabolic-sar",
    "Parabolic SAR"
  ],
  [
    "vwap",
    "Volume Weighted Average Price"
  ],
  [
    "pivot-points",
    "Pivot Points Standard"
  ],
  [
    "52-week-high-low",
    "52 Week High/Low"
  ],
  [
    "zigzag",
    "ZigZag"
  ],
  [
    "williams-fractal",
    "Williams Fractal"
  ]
];

const ma = (maType, length, color) => ({ type: "moving-average", inputs: { maType, length, ...(color ? { color } : {}) } });
const ema = (length, color) => ma("EMA", length, color);
const sma = (length, color) => ma("SMA", length, color);

// Native ledger format: Vela persists type plus input overrides; no script engine.
export const WORKSPACE_PRESETS = [
  { id: "essential", natives: [ema(50), "rsi", "volume"] },
  { id: "momentum", natives: [ema(21), "bollinger-bands", "macd", "rsi", "volume-flow-indicator"] },
  { id: "volumeFlow", natives: [sma(50), "vpvr", "awesome-oscillator", "chaikin-oscillator"] },
  { id: "trendFollowing", natives: [ema(20, "#2962ff"), ema(50, "#ff9800"), ema(200, "#ab47bc"), "average-directional-index", "supertrend"] },
  { id: "breakout", natives: ["donchian-channels", ema(50), "average-true-range", "volume"] },
  { id: "meanReversion", natives: ["bollinger-bands", "rsi", "stochastic", "commodity-channel-index"] },
  { id: "intraday", natives: ["vwap", ema(9, "#2962ff"), ema(21, "#ff9800"), "pivot-points", "volume"] },
  { id: "longTerm", natives: [sma(50, "#2962ff"), sma(200, "#ff9800"), "macd", "on-balance-volume"] },
  { id: "volatility", natives: ["bollinger-bands", "keltner-channels", "average-true-range", "bandwidth"] },
];

export function createPresetState(id, symbol, timeframe = "60") {
  const preset = WORKSPACE_PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error("Unknown workspace preset");
  return {
    version: 1,
    layout: "single",
    charts: [{
      id: "c0", symbol, timeframe,
      indicators: { manifest: [], natives: preset.natives.map((entry) => typeof entry === "string" ? entry : { ...entry, inputs: { ...entry.inputs } }) },
    }],
  };
}

export function nativeWorkspaceIndicatorNames(workspace) {
  const ledger = workspace?.vela_state?.charts?.[0]?.indicators?.natives;
  if (!Array.isArray(ledger)) return null;
  const titles = new Map(STANDARD_INDICATORS);
  return ledger.map((entry) => {
    const type = typeof entry === "string" ? entry : entry?.type;
    if (type === "moving-average" && entry?.inputs?.maType && entry?.inputs?.length) {
      return `${entry.inputs.maType} ${entry.inputs.length}`;
    }
    return titles.get(type) || type;
  }).filter(Boolean);
}

// Guest workspaces are public templates, not account-owned API resources.
export function createGuestWorkspace(id, symbol = "yahoo:BTC-USD") {
  const preset = WORKSPACE_PRESETS.find((item) => `guest-preset-${item.id}` === id);
  if (!preset) return null;
  const vela_state = createPresetState(preset.id, symbol);
  const types = preset.natives.map((entry) => typeof entry === "string" ? entry : entry.type);
  return {
    id, presetId: preset.id, interval: "1h",
    indicators: { ribbon: false, volume: types.includes("volume"), volumeProfile: types.includes("vpvr"),
      rsi: types.includes("rsi"), macd: types.includes("macd"), stochasticRsi: types.includes("stochastic-rsi") },
    active_pinescript: "", pinescripts: [], vela_state,
  };
}

export function createGuestWorkspaces() {
  return WORKSPACE_PRESETS.map(({ id }) => createGuestWorkspace(`guest-preset-${id}`));
}
