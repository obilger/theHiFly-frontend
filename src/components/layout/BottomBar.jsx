import { useEffect, useState } from "react";
import { useTranslation } from "@/i18n/LanguageContext";

const RANGES = [
  { id: "1D", sec: 86400 },
  { id: "5D", sec: 5 * 86400 },
  { id: "1M", sec: 30 * 86400 },
  { id: "3M", sec: 91 * 86400 },
  { id: "6M", sec: 182 * 86400 },
  { id: "YTD", sec: null },
  { id: "1Y", sec: 365 * 86400 },
  { id: "5Y", sec: 5 * 365 * 86400 },
  { id: "All", sec: 0 },
];

const Btn = ({ children, onClick, active, testId, title }) => (
  <button
    type="button"
    title={title}
    data-testid={testId}
    onClick={onClick}
    className={`h-6 px-2 rounded text-[12px] font-medium transition-colors ${active ? "text-[#2962ff] bg-[#2962ff]/10" : "text-[#b2b5be] hover:bg-[#2a2e39]"}`}
  >
    {children}
  </button>
);

export const BottomBar = ({ data, sync, priceMode, onPriceMode }) => {
  const { t, lang } = useTranslation();
  const [range, setRange] = useState(null);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const apply = (r) => {
    setRange(r.id);
    const list = data?.candles || [];
    if (!list.length) return;
    const last = list[list.length - 1].time;
    if (r.sec === 0) return sync.fitAll();
    let from;
    if (r.sec == null) {
      const d = new Date(last * 1000);
      from = Math.floor(Date.UTC(d.getUTCFullYear(), 0, 1) / 1000);
    } else from = last - r.sec;
    from = Math.max(from, list[0].time);
    sync.applyTimeRange({ from, to: last });
  };

  const tz = -now.getTimezoneOffset() / 60;
  const tzLabel = `UTC${tz >= 0 ? "+" : ""}${tz}`;

  return (
    <footer className="h-[30px] shrink-0 border-t border-[#2a2e39] bg-[#131722] flex items-center px-2 gap-0.5" data-testid="bottom-bar">
      {RANGES.map((r) => (
        <Btn key={r.id} testId={`range-${r.id}`} active={range === r.id} onClick={() => apply(r)} title={t("tools.timeRange", { range: r.id })}>
          {r.id}
        </Btn>
      ))}
      <div className="flex-1" />
      <span className="text-[12px] text-[#b2b5be] tabular-nums px-2" data-testid="clock">
        {now.toLocaleTimeString(lang === "en" ? "en-US" : `${lang}-${lang.toUpperCase()}`)} <span className="text-[#787b86]">({tzLabel})</span>
      </span>
      <div className="w-px h-5 bg-[#2a2e39] mx-1" />
      <Btn testId="price-mode-percent" active={priceMode === "percent"} onClick={() => onPriceMode(priceMode === "percent" ? "normal" : "percent")} title={t("tools.percent")}>%</Btn>
      <Btn testId="price-mode-log" active={priceMode === "log"} onClick={() => onPriceMode(priceMode === "log" ? "normal" : "log")} title={t("tools.log")}>log</Btn>
      <Btn testId="price-mode-auto" active={priceMode === "normal"} onClick={() => onPriceMode("normal")} title={t("tools.auto")}>auto</Btn>
    </footer>
  );
};
