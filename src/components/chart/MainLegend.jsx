import { Eye, EyeOff, Loader2, Settings2 } from "lucide-react";
import { C, ribbonColor } from "@/lib/chartTheme";
import { displaySymbol, fmtChange, fmtPct, fmtPrice, fmtVolume } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

const INTERVAL_LABEL = { "1m": "1", "5m": "5", "15m": "15", "30m": "30", "1h": "1h", "4h": "4h", "1D": "D", "1W": "W", "1M": "M" };

const EyeToggle = ({ id, visible, onToggle, t }) => (
  <button
    type="button"
    title={visible ? t("indicators.hide") : t("indicators.show")}
    data-testid={`legend-toggle-${id}`}
    onClick={() => onToggle(id)}
    className={`pointer-events-auto w-[18px] h-[18px] rounded grid place-items-center transition-opacity hover:bg-[#2a2e39] ${visible ? "opacity-0 group-hover:opacity-100 text-[#b2b5be]" : "opacity-100 text-[#787b86]"}`}
  >
    {visible ? <Eye size={12} /> : <EyeOff size={12} />}
  </button>
);

const GearBtn = ({ id, onOpen, t }) => (
  <button
    type="button"
    title={t("indicators.settings")}
    data-testid={`legend-settings-${id}`}
    onClick={() => onOpen(id)}
    className="pointer-events-auto w-[18px] h-[18px] rounded grid place-items-center opacity-0 group-hover:opacity-100 text-[#b2b5be] hover:bg-[#2a2e39]"
  >
    <Settings2 size={12} />
  </button>
);

export const MainLegend = ({ data, candles, hover, symbol, interval, indicators, loading, chartType, onToggleIndicator, onOpenSettings }) => {
  const { t } = useTranslation();
  const list = candles || data?.candles || [];
  const last = list[list.length - 1];
  const candle = hover?.candle || last;
  const idx = candle ? list.findIndex((c) => c.time === candle.time) : -1;
  const prev = idx > 0 ? list[idx - 1] : null;
  const change = candle && prev ? candle.close - prev.close : null;
  const pct = change != null && prev ? (change / prev.close) * 100 : null;
  const up = candle ? candle.close >= candle.open : true;
  const color = up ? C.up : C.down;
  const meta = data?.meta;
  const periods = data?.params?.ema || [];
  const emaVals = hover?.emaVals || periods.map((p) => {
    const arr = data?.ema?.[String(p)];
    return arr?.length ? arr[arr.length - 1].value : null;
  });

  return (
    <div className="absolute left-2 top-1.5 z-10 pointer-events-none select-none text-[12px] leading-[18px] font-medium" data-testid="main-legend">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[#d1d4dc] text-[14px] font-semibold" data-testid="legend-symbol">{displaySymbol(symbol)}</span>
        <span className="text-[#787b86]">·</span>
        <span className="text-[#d1d4dc]" data-testid="legend-interval">{INTERVAL_LABEL[interval] || interval}</span>
        <span className="text-[#787b86]">·</span>
        <span className="text-[#787b86]">{meta?.exchange || "—"}</span>
        {chartType === "heikin" && <span className="text-[#787b86] text-[11px]" data-testid="legend-chart-type">Heikin Ashi</span>}
        {loading && <Loader2 size={13} className="animate-spin text-[#787b86]" data-testid="legend-loading" />}
        {candle && (
          <span className="flex items-center gap-1.5 text-[#b2b5be]" data-testid="legend-ohlc">
            <span>O<span style={{ color }} className="ml-0.5">{fmtPrice(candle.open, candle.close)}</span></span>
            <span>H<span style={{ color }} className="ml-0.5">{fmtPrice(candle.high, candle.close)}</span></span>
            <span>L<span style={{ color }} className="ml-0.5">{fmtPrice(candle.low, candle.close)}</span></span>
            <span>C<span style={{ color }} className="ml-0.5">{fmtPrice(candle.close, candle.close)}</span></span>
            {change != null && (
              <span style={{ color: change >= 0 ? C.up : C.down }}>
                {fmtChange(change, candle.close)} ({fmtPct(pct)})
              </span>
            )}
          </span>
        )}
      </div>
      {candle && (
        <div className={`group pointer-events-auto w-fit flex items-center gap-1.5 ${indicators.volume ? "text-[#b2b5be]" : "text-[#50535e]"}`} data-testid="legend-volume">
          <span>{t("indicators.volume")} {indicators.volume && <span style={{ color }}>{fmtVolume(candle.volume)}</span>}</span>
          <EyeToggle id="volume" visible={indicators.volume} onToggle={onToggleIndicator} t={t} />
        </div>
      )}
      <div className={`group pointer-events-auto w-fit flex items-center gap-1.5 flex-wrap ${indicators.ribbon ? "text-[#b2b5be]" : "text-[#50535e]"}`} data-testid="legend-ema">
        <span>EMA Ribbon <span className={indicators.ribbon ? "text-[#787b86]" : ""}>{periods.join(" ")}</span></span>
        {indicators.ribbon && emaVals.map((v, i) => (
          <span key={periods[i]} style={{ color: ribbonColor(i, periods.length) }}>{v != null ? fmtPrice(v, candle?.close) : "—"}</span>
        ))}
        <EyeToggle id="ribbon" visible={indicators.ribbon} onToggle={onToggleIndicator} t={t} />
        <GearBtn id="ribbon" onOpen={onOpenSettings} t={t} />
      </div>
      <div className={`group pointer-events-auto w-fit flex items-center gap-1.5 ${indicators.volumeProfile ? "text-[#b2b5be]" : "text-[#50535e]"}`} data-testid="legend-volume-profile">
        <span>Volume Profile <span className={indicators.volumeProfile ? "text-[#787b86]" : ""}>{t("indicators.visibleRange")}</span></span>
        <EyeToggle id="volumeProfile" visible={indicators.volumeProfile} onToggle={onToggleIndicator} t={t} />
        <GearBtn id="volumeProfile" onOpen={onOpenSettings} t={t} />
      </div>
    </div>
  );
};
