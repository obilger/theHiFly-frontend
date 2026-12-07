import { useState, useId } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

export const AlertDialog = ({
  open,
  onOpenChange,
  symbol,
  currentPrice,
  onCreate,
  editAlert = null,
}) => {
  const { t } = useTranslation();
  const [condition, setCondition] = useState(editAlert?.condition || "above");
  const [target, setTarget] = useState(editAlert?.target || "Price");
  const [targetPrice, setTargetPrice] = useState(editAlert?.price ? String(editAlert.price) : currentPrice ? String(currentPrice) : "");
  const [frequency, setFrequency] = useState(editAlert?.frequency || "once");
  const [note, setNote] = useState(editAlert?.note || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const priceId = useId();
  const defaultExp = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16);
  const [expiresAt, setExpiresAt] = useState(editAlert?.expires_at ? editAlert.expires_at.slice(0, 16) : defaultExp);

  const submit = async () => {
    setError(null);
    const p = parseFloat(targetPrice);
    if (isNaN(p) || p <= 0) {
      setError(t("indicators.valuesBetween2and500"));
      return;
    }
    setSaving(true);
    try {
      await onCreate({
        symbol,
        price: p,
        condition,
        target,
        frequency,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        note: note.trim() || undefined,
      });
      onOpenChange(false);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || t("auth.genericError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#181a20] border-[#2a2e39] text-[#d1d4dc] max-w-md p-0 gap-0 rounded-xl shadow-2xl overflow-hidden" data-testid="alert-dialog">
        {/* Header */}
        <div className="px-5 h-14 flex items-center justify-between border-b border-[#2a2e39]/60">
          <div className="flex items-center gap-2">
            <DialogTitle className="text-[13px] font-semibold text-white">
              {editAlert ? t("alerts.editAlertOn") : t("alerts.createAlertOn")}{" "}
              <span className="text-[#2962ff] ml-1">{displaySymbol(symbol)}</span>
            </DialogTitle>
          </div>
        </div>

        {/* Content Form */}
        <div className="p-5 space-y-4" onKeyDown={(e) => e.key === "Enter" && submit()}>
          {/* Condition Row */}
          <div className="grid grid-cols-3 gap-3 items-center">
            <span className="text-[13px] text-[#8f96a3]">{t("alerts.condition")}</span>
            <div className="col-span-2 space-y-2">
              <select
                data-testid="alert-target-select"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full h-9 rounded-md bg-[#222631] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[13px] text-white"
              >
                <option value="Price">{t("alerts.price")}</option>
              </select>

              <select
                data-testid="alert-condition-select"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="w-full h-9 rounded-md bg-[#222631] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[13px] text-white"
              >
                <option value="above">{t("alerts.crossingUp")}</option>
                <option value="below">{t("alerts.crossingDown")}</option>
              </select>

              <div className="flex gap-2">
                <select
                  disabled
                  className="w-1/3 h-9 rounded-md bg-[#222631]/50 border border-[#2a2e39] outline-none px-3 text-[13px] text-[#787b86]"
                >
                  <option>{t("alerts.value")}</option>
                </select>
                <input
                  id={priceId}
                  autoFocus
                  data-testid="alert-price-input"
                  type="number"
                  step="any"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder={t("alerts.price")}
                  className="w-2/3 h-9 rounded-md bg-[#222631] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[13px] text-white placeholder:text-[#787b86] font-mono"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#2a2e39]/50 my-2" />

          {/* Trigger Frequency */}
          <div className="grid grid-cols-3 gap-3 items-center">
            <span className="text-[13px] text-[#8f96a3]">{t("alerts.trigger")}</span>
            <select
              data-testid="alert-frequency-select"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              className="col-span-2 h-9 rounded-md bg-[#222631] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[13px] text-white"
            >
              <option value="once">{t("alerts.onceOnly")}</option>
              <option value="every">{t("alerts.everyTime")}</option>
            </select>
          </div>

          {/* Expiration Date/Time */}
          <div className="grid grid-cols-3 gap-3 items-center">
            <span className="text-[13px] text-[#8f96a3]">{t("alerts.expiration")}</span>
            <input
              data-testid="alert-expiration-input"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="col-span-2 h-9 rounded-md bg-[#222631] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[13px] text-white font-mono"
            />
          </div>

          {/* Alert Message/Note */}
          <div className="grid grid-cols-3 gap-3 items-center">
            <span className="text-[13px] text-[#8f96a3]">{t("alerts.message")}</span>
            <div className="col-span-2">
              <input
                data-testid="alert-note-input"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={100}
                placeholder={`${displaySymbol(symbol)} ${condition === "above" ? t("alerts.crossingUp") : t("alerts.crossingDown")} ${targetPrice}`}
                className="w-full h-9 rounded-md bg-[#222631] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[13px] text-white placeholder:text-[#555a66]"
              />
            </div>
          </div>

          {error && <div className="text-[13px] text-[#f23645]" data-testid="alert-error">{error}</div>}

          {/* Modal Actions */}
          <div className="flex justify-end gap-3 pt-3 border-t border-[#2a2e39]/50">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              data-testid="alert-cancel-button"
              className="h-9 px-4 rounded-md text-[13px] text-[#b2b5be] hover:bg-[#2a2e39] transition-colors"
            >
              {t("alerts.cancel")}
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={saving}
              data-testid="alert-create-button"
              className="h-9 px-5 rounded-md bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-60 text-white text-[13px] font-semibold transition-colors shadow-lg"
            >
              {editAlert ? t("alerts.save") : t("alerts.create")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
