export const SOURCES = [
  { id: "close", label: "Clôture" },
  { id: "open", label: "Ouverture" },
  { id: "high", label: "Plus haut" },
  { id: "low", label: "Plus bas" },
  { id: "hl2", label: "(H+L)/2" },
  { id: "hlc3", label: "(H+L+C)/3" },
  { id: "ohlc4", label: "(O+H+L+C)/4" },
];

export const DEFAULT_PARAMS = {
  ema: [20, 25, 30, 35, 40, 45, 50, 55],
  emaSource: "close",
  emaWidth: 1,
  rsi: 14,
  rsiSource: "close",
  rsiUpper: 70,
  rsiLower: 30,
  rsiColor: "#7e57c2",
  rsiWidth: 1,
  rsiMa: { enabled: true, type: "sma", length: 14, color: "#ff9800", width: 1 },
  macd: { fast: 12, slow: 26, signal: 9 },
  macdSource: "close",
  macdColors: { macd: "#2962ff", signal: "#ff6d00", up: "#26a69a", down: "#ef5350" },
  vp: { rows: 60, width: 30, poc: true },
};

export const mergeParams = (stored) => ({
  ...DEFAULT_PARAMS,
  ...(stored || {}),
  rsiMa: { ...DEFAULT_PARAMS.rsiMa, ...(stored?.rsiMa || {}) },
  macd: { ...DEFAULT_PARAMS.macd, ...(stored?.macd || {}) },
  macdColors: { ...DEFAULT_PARAMS.macdColors, ...(stored?.macdColors || {}) },
  vp: { ...DEFAULT_PARAMS.vp, ...(stored?.vp || {}) },
});

export const INDICATOR_LABELS = { ribbon: "EMA Ribbon", volume: "Volume", volumeProfile: "Volume Profile", rsi: "RSI", macd: "MACD", stochasticRsi: "Stochastic RSI" };
