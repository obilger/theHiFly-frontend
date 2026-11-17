import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEFAULT_PARAMS } from "@/lib/indicatorParams";
import { useTranslation } from "@/i18n/LanguageContext";

const Row = ({ label, children }) => (
  <label className="flex items-center justify-between text-[13px] text-[#b2b5be] py-1">
    <span>{label}</span>
    {children}
  </label>
);

const NumInput = ({ value, onChange, min, max, step = 1, testId }) => (
  <input
    type="number"
    min={min}
    max={max}
    step={step}
    data-testid={testId}
    value={value}
    onChange={(e) => onChange(Number(e.target.value))}
    className="w-20 h-7 rounded bg-[#131722] border border-[#2a2e39] text-right px-2 text-[12px] text-[#d1d4dc] focus:border-[#2962ff] outline-none"
  />
);

const Color = ({ value, onChange, testId }) => (
  <input
    type="color"
    value={value}
    data-testid={testId}
    onChange={(e) => onChange(e.target.value)}
    className="w-7 h-7 rounded border border-[#2a2e39] bg-transparent cursor-pointer"
  />
);

const Select = ({ value, onChange, options, testId }) => (
  <select
    value={value}
    data-testid={testId}
    onChange={(e) => onChange(e.target.value)}
    className="h-7 rounded bg-[#131722] border border-[#2a2e39] px-2 text-[12px] text-[#d1d4dc] focus:border-[#2962ff] outline-none cursor-pointer"
  >
    {options.map((o) => (
      <option key={o.value || o} value={o.value || o}>{o.label || o}</option>
    ))}
  </select>
);

export const IndicatorSettingsDialog = ({ id, open, params, onSave, onClose }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => (params ? JSON.parse(JSON.stringify(params)) : null));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (params) setDraft(JSON.parse(JSON.stringify(params)));
    setError(null);
  }, [params, open]);

  if (!draft) return null;

  const set = (key, val) => setDraft((d) => ({ ...d, [key]: val }));
  const setNested = (parent, obj) => setDraft((d) => ({ ...d, [parent]: { ...d[parent], ...obj } }));

  const validate = () => {
    const d = draft;
    const num = (v, min = 1, max = 500) => Number.isInteger(v) && v >= min && v <= max;
    if (id === "ribbon") {
      const vals = (Array.isArray(d.ema) ? d.ema : String(d.ema).split(",").map((s) => Number(s.trim()))).filter(Boolean);
      if (!vals.length || vals.length > 12 || !vals.every((v) => Number.isInteger(v) && v >= 2 && v <= 500)) {
        return t("indicators.periodsValidation");
      }
    } else if (id === "rsi") {
      if (!num(d.rsi, 2)) return t("indicators.valuesBetween2and500");
      if (d.rsiMa?.enabled && !num(d.rsiMa.length, 2)) return t("indicators.valuesBetween2and500");
      if (Number(d.rsiLower) < 0 || Number(d.rsiLower) >= Number(d.rsiUpper) || Number(d.rsiUpper) > 100) {
        return t("indicators.rsiUpperValidation");
      }
    } else if (id === "macd") {
      const { fast, slow, signal } = d.macd;
      if (![fast, slow, signal].every((v) => num(v, 2))) return t("indicators.valuesBetween2and500");
      if (Number(fast) >= Number(slow)) return t("indicators.fastMustBeLower");
    } else if (id === "volumeProfile") {
      const { rows, width } = d.vp;
      if (!num(rows, 10, 200)) return "Rows : 10 - 200";
      if (!num(width, 10, 80)) return "Width : 10% - 80%";
    }
    return null;
  };

  const handleSave = () => {
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    const finalDraft = { ...draft };
    if (id === "ribbon" && typeof finalDraft.ema === "string") {
      finalDraft.ema = finalDraft.ema.split(",").map((s) => Number(s.trim())).filter(Boolean);
    }
    onSave(id, finalDraft);
    onClose();
  };

  const reset = () => {
    setDraft(JSON.parse(JSON.stringify(DEFAULT_PARAMS)));
    setError(null);
  };

  const d = draft;
  const titles = {
    ribbon: "EMA Ribbon",
    volume: t("indicators.volume"),
    volumeProfile: "Volume Profile",
    rsi: "RSI",
    macd: "MACD",
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] max-w-md p-0 gap-0" data-testid="indicator-settings-dialog">
        <div className="px-4 h-12 flex items-center justify-between border-b border-[#2a2e39]">
          <DialogTitle className="text-[14px] font-semibold">{titles[id] || t("indicators.settings")}</DialogTitle>
        </div>

        <Tabs defaultValue="inputs" className="p-4">
          <TabsList className="bg-transparent border-b border-[#2a2e39] p-0 h-auto rounded-none w-full justify-start gap-4">
            <TabsTrigger value="inputs" data-testid="settings-tab-inputs" className="data-[state=active]:bg-transparent data-[state=active]:text-[#2962ff] data-[state=active]:shadow-none text-[#b2b5be] rounded-none border-b-2 border-transparent data-[state=active]:border-[#2962ff]">{t("indicators.inputs")}</TabsTrigger>
            <TabsTrigger value="style" data-testid="settings-tab-style" className="data-[state=active]:bg-transparent data-[state=active]:text-[#2962ff] data-[state=active]:shadow-none text-[#b2b5be] rounded-none border-b-2 border-transparent data-[state=active]:border-[#2962ff]">{t("indicators.style")}</TabsTrigger>
          </TabsList>

          <TabsContent value="inputs" className="pt-3 space-y-2">
            {id === "ribbon" && (
              <div>
                <div className="text-[#b2b5be] mb-1">{t("indicators.periodsComma")}</div>
                <input
                  type="text"
                  data-testid="input-ema-periods"
                  value={Array.isArray(d.ema) ? d.ema.join(", ") : d.ema}
                  onChange={(e) => set("ema", e.target.value)}
                  placeholder="20, 50, 100, 200"
                  className="w-full h-8 rounded bg-[#131722] border border-[#2a2e39] px-2 text-[12px] text-[#d1d4dc] focus:border-[#2962ff] outline-none"
                />
              </div>
            )}
            {id === "volume" && <div className="text-[12px] text-[#787b86]">{t("indicators.volumeNoInputs")}</div>}
            {id === "volumeProfile" && (
              <>
                <Row label={t("indicators.rowCount")}><NumInput value={d.vp.rows} onChange={(v) => setNested("vp", { rows: v })} min={10} max={200} testId="input-vp-rows" /></Row>
                <Row label={t("indicators.chartWidthPct")}><NumInput value={d.vp.width} onChange={(v) => setNested("vp", { width: v })} min={10} max={80} testId="input-vp-width" /></Row>
              </>
            )}
            {id === "rsi" && (
              <>
                <Row label={t("indicators.rsiLength")}><NumInput value={d.rsi} onChange={(v) => set("rsi", v)} min={2} max={500} testId="input-rsi-length" /></Row>
                <Row label={t("indicators.source")}>
                  <Select value={d.rsiSource || "close"} onChange={(v) => set("rsiSource", v)} options={["close", "open", "high", "low", "hl2", "hlc3", "ohlc4"]} testId="input-rsi-source" />
                </Row>
                <Row label={t("indicators.maType")}>
                  <Select value={d.rsiMa.type} onChange={(v) => setNested("rsiMa", { type: v })} options={["sma", "ema"]} testId="input-rsi-ma-type" />
                </Row>
                <Row label={t("indicators.maLength")}><NumInput value={d.rsiMa.length} onChange={(v) => setNested("rsiMa", { length: v })} min={2} max={500} testId="input-rsi-ma-length" /></Row>
              </>
            )}
            {id === "macd" && (
              <>
                <Row label={t("indicators.fastLength")}><NumInput value={d.macd.fast} onChange={(v) => setNested("macd", { fast: v })} min={2} max={500} testId="input-macd-fast" /></Row>
                <Row label={t("indicators.slowLength")}><NumInput value={d.macd.slow} onChange={(v) => setNested("macd", { slow: v })} min={2} max={500} testId="input-macd-slow" /></Row>
                <Row label={t("indicators.signalSmoothing")}><NumInput value={d.macd.signal} onChange={(v) => setNested("macd", { signal: v })} min={2} max={500} testId="input-macd-signal" /></Row>
                <Row label={t("indicators.source")}>
                  <Select value={d.macdSource || "close"} onChange={(v) => set("macdSource", v)} options={["close", "open", "high", "low"]} testId="input-macd-source" />
                </Row>
              </>
            )}
          </TabsContent>

          <TabsContent value="style" className="pt-3 space-y-2">
            {id === "ribbon" && <Row label={t("indicators.lineThickness")}><NumInput value={d.ribbonWidth || 2} onChange={(v) => set("ribbonWidth", v)} min={1} max={5} testId="input-ribbon-width" /></Row>}
            {id === "rsi" && (
              <>
                <Row label={t("indicators.rsiColor")}><Color value={d.rsiColor} onChange={(v) => set("rsiColor", v)} testId="rsi-color" /></Row>
                <Row label={t("indicators.rsiThickness")}><NumInput value={d.rsiWidth} onChange={(v) => set("rsiWidth", v)} min={1} max={5} testId="rsi-width" /></Row>
                <Row label={t("indicators.maOnRsi")}><input type="checkbox" checked={d.rsiMa.enabled} onChange={(e) => setNested("rsiMa", { enabled: e.target.checked })} data-testid="rsi-ma-toggle" className="w-4 h-4 cursor-pointer" /></Row>
                <Row label={t("indicators.maColor")}><Color value={d.rsiMa.color} onChange={(v) => setNested("rsiMa", { color: v })} testId="rsi-ma-color" /></Row>
                <Row label={t("indicators.maThickness")}><NumInput value={d.rsiMa.width} onChange={(v) => setNested("rsiMa", { width: v })} min={1} max={5} testId="rsi-ma-width" /></Row>
                <Row label={t("indicators.upperBand")}><NumInput value={d.rsiUpper} onChange={(v) => set("rsiUpper", v)} min={1} max={99} testId="rsi-upper" /></Row>
                <Row label={t("indicators.lowerBand")}><NumInput value={d.rsiLower} onChange={(v) => set("rsiLower", v)} min={1} max={99} testId="rsi-lower" /></Row>
              </>
            )}
            {id === "macd" && (
              <>
                <Row label={t("indicators.macdLine")}><Color value={d.macdColors.macd} onChange={(v) => setNested("macdColors", { macd: v })} testId="macd-color-macd" /></Row>
                <Row label={t("indicators.signalLine")}><Color value={d.macdColors.signal} onChange={(v) => setNested("macdColors", { signal: v })} testId="macd-color-signal" /></Row>
                <Row label={t("indicators.bullishHist")}><Color value={d.macdColors.up} onChange={(v) => setNested("macdColors", { up: v })} testId="macd-color-up" /></Row>
                <Row label={t("indicators.bearishHist")}><Color value={d.macdColors.down} onChange={(v) => setNested("macdColors", { down: v })} testId="macd-color-down" /></Row>
              </>
            )}
            {id === "volumeProfile" && (
              <>
                <Row label={t("indicators.showPoc")}><input type="checkbox" checked={d.vp.showPoc} onChange={(e) => setNested("vp", { showPoc: e.target.checked })} data-testid="vp-poc-toggle" className="w-4 h-4 cursor-pointer" /></Row>
                <div className="text-[12px] text-[#787b86]">{t("indicators.volumeProfileColors")}</div>
              </>
            )}
          </TabsContent>
        </Tabs>

        {error && <div className="px-4 text-[12px] text-[#f23645] pb-2" data-testid="settings-error">{error}</div>}

        <div className="p-3 border-t border-[#2a2e39] flex items-center justify-between">
          <button type="button" onClick={reset} data-testid="indicator-settings-reset" className="h-8 px-3 rounded text-[12px] text-[#787b86] hover:text-[#d1d4dc] hover:bg-[#2a2e39]">{t("indicators.defaultValues")}</button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} data-testid="indicator-settings-cancel" className="h-8 px-3 rounded text-[12px] text-[#b2b5be] hover:bg-[#2a2e39]">{t("indicators.cancel")}</button>
            <button type="button" onClick={handleSave} data-testid="indicator-settings-save" className="h-8 px-4 rounded bg-[#2962ff] hover:bg-[#1e53e5] text-white text-[12px] font-semibold">{t("indicators.ok")}</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
