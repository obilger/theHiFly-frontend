import { Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/i18n/LanguageContext";
import { DEFAULT_PARAMS } from "@/lib/indicatorParams";

export const IndicatorsMenu = ({ children, indicators = {}, onToggle, params = DEFAULT_PARAMS, onOpenSettings }) => {
  const { t } = useTranslation();
  const safeParams = params || DEFAULT_PARAMS;

  const ITEMS = [
    { id: "ribbon", label: "EMA Ribbon", desc: (p) => p?.ema ? `${p.ema.length} EMA (${p.ema.join(", ")})` : "", editable: true },
    { id: "volume", label: t("indicators.volume"), desc: () => t("indicators.histogram") },
    { id: "volumeProfile", label: "Volume Profile", desc: (p) => p?.vp ? `${p.vp.rows} rows · ${p.vp.width} %` : "", editable: true },
    { id: "rsi", label: "RSI", desc: (p) => p?.rsi ? `${p.rsi} periods${p?.rsiMa?.enabled ? ` · ${p.rsiMa.type?.toUpperCase()} ${p.rsiMa.length}` : ""}` : "", editable: true },
    { id: "macd", label: "MACD", desc: (p) => p?.macd ? `${p.macd.fast} / ${p.macd.slow} / ${p.macd.signal}` : "", editable: true },
  ];

  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent side="bottom" align="start" sideOffset={6} collisionPadding={8} className="w-80 p-0 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc]" data-testid="indicators-menu">
        <div className="px-3 py-2 border-b border-[#2a2e39] text-[12px] font-semibold uppercase tracking-wide text-[#787b86]">{t("indicators.activeIndicators")}</div>
        <ul className="py-1">
          {ITEMS.map((it) => (
            <li key={it.id} className="border-b border-transparent">
              <div className="flex items-center justify-between px-3 py-2 hover:bg-[#2a2e39]/60">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium">{it.label}</div>
                  <div className="text-[11px] text-[#787b86] truncate" data-testid={`indicator-desc-${it.id}`}>{it.desc(safeParams)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {it.editable && (
                    <button
                      type="button"
                      title={t("indicators.settings")}
                      data-testid={`indicator-settings-button-${it.id}`}
                      onClick={() => onOpenSettings(it.id)}
                      className="w-7 h-7 rounded grid place-items-center transition-colors text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]"
                    >
                      <Settings2 size={14} />
                    </button>
                  )}
                  <Switch checked={!!indicators[it.id]} onCheckedChange={() => onToggle(it.id)} data-testid={`indicator-toggle-${it.id}`} className="data-[state=checked]:bg-[#2962ff]" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
};
