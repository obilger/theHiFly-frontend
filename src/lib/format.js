export const displaySymbol = (s = "") => s.replace(/=X$/, "").replace(/=F$/, "").replace(/^\^/, "");

export const precisionFor = (price) => {
  if (price == null) return 2;
  const a = Math.abs(price);
  if (a < 0.01) return 6;
  if (a < 2) return 5;
  if (a < 10) return 4;
  if (a < 1000) return 2;
  return 2;
};

export const fmtPrice = (v, ref = v) => {
  if (v == null || Number.isNaN(v)) return "—";
  const p = precisionFor(ref);
  return v.toLocaleString("fr-FR", { minimumFractionDigits: p, maximumFractionDigits: p });
};

export const fmtChange = (v, ref) => {
  if (v == null) return "—";
  return `${v > 0 ? "+" : ""}${fmtPrice(v, ref)}`;
};

export const fmtPct = (v) => {
  if (v == null) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(2).replace(".", ",")} %`;
};

export const fmtVolume = (v) => {
  if (v == null) return "—";
  const a = Math.abs(v);
  if (a >= 1e12) return `${(v / 1e12).toFixed(2)} T`;
  if (a >= 1e9) return `${(v / 1e9).toFixed(2)} Md`;
  if (a >= 1e6) return `${(v / 1e6).toFixed(2)} M`;
  if (a >= 1e3) return `${(v / 1e3).toFixed(2)} k`;
  return String(Math.round(v));
};

export const fmtCompact = (v, digits = 2) => (v == null ? "—" : v.toFixed(digits).replace(".", ","));

export const INTERVALS = [
  { id: "1m", label: "1m" },
  { id: "5m", label: "5m" },
  { id: "15m", label: "15m" },
  { id: "30m", label: "30m" },
  { id: "1h", label: "1h" },
  { id: "4h", label: "4h" },
  { id: "1D", label: "D" },
  { id: "1W", label: "W" },
  { id: "1M", label: "M" },
];
