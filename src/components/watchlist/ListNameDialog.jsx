import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LIST_COLORS } from "@/hooks/useWatchlist";
import { useTranslation } from "@/i18n/LanguageContext";

export const ListNameDialog = ({ open, onOpenChange, mode, list, onSubmit }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [color, setColor] = useState(LIST_COLORS[4]);

  useEffect(() => {
    if (open) {
      setName(mode === "rename" ? list?.name || "" : "");
      setColor(mode === "rename" ? list?.color || LIST_COLORS[4] : LIST_COLORS[4]);
    }
  }, [open, mode, list]);

  const submit = () => {
    if (!name.trim()) return;
    onSubmit(name, color);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] max-w-sm p-0 gap-0" data-testid="list-name-dialog">
        <div className="px-4 h-12 flex items-center border-b border-[#2a2e39]">
          <DialogTitle className="text-[14px] font-semibold">
            {mode === "rename" ? t("watchlist.renameWatchlist") : t("watchlist.newWatchlist")}
          </DialogTitle>
        </div>
        <div className="p-4 space-y-4" onKeyDown={(e) => e.key === "Enter" && submit()}>
          <label className="block">
            <div className="text-[11px] uppercase tracking-wide text-[#787b86] mb-1.5">{t("watchlist.name")}</div>
            <input
              autoFocus
              data-testid="list-name-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder={t("watchlist.namePlaceholder")}
              className="w-full h-9 rounded bg-[#131722] border border-[#2a2e39] focus:border-[#2962ff] outline-none px-3 text-[#d1d4dc] placeholder:text-[#787b86]"
            />
          </label>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-[#787b86] mb-1.5">{t("watchlist.color")}</div>
            <div className="grid grid-cols-7 gap-2">
              {LIST_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  data-testid={`list-color-${c.slice(1)}`}
                  onClick={() => setColor(c)}
                  className="w-7 h-7 rounded-full grid place-items-center ring-offset-2 ring-offset-[#1e222d] transition-transform hover:scale-110"
                  style={{ background: c, boxShadow: color === c ? `0 0 0 2px #1e222d, 0 0 0 4px ${c}` : "none" }}
                >
                  {color === c && <Check size={14} className="text-[#131722]" />}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => onOpenChange(false)} data-testid="list-name-cancel" className="h-8 px-3 rounded text-[12px] text-[#b2b5be] hover:bg-[#2a2e39]">
              {t("watchlist.cancel")}
            </button>
            <button type="button" onClick={submit} disabled={!name.trim()} data-testid="list-name-submit" className="h-8 px-4 rounded bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-50 text-white text-[12px] font-semibold">
              {mode === "rename" ? t("watchlist.save") : t("watchlist.create")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
