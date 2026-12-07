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
      <DialogContent className="bg-card border-border text-card-foreground max-w-sm p-0 gap-0" data-testid="list-name-dialog">
        <div className="px-4 h-12 flex items-center border-b border-border">
          <DialogTitle className="text-[13px] font-semibold">
            {mode === "rename" ? t("watchlist.renameWatchlist") : t("watchlist.newWatchlist")}
          </DialogTitle>
        </div>
        <div className="p-4 space-y-4" onKeyDown={(e) => e.key === "Enter" && submit()}>
          <label className="block">
            <div className="text-[13px] uppercase tracking-wide text-muted-foreground mb-1.5">{t("watchlist.name")}</div>
            <input
              autoFocus
              data-testid="list-name-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder={t("watchlist.namePlaceholder")}
              className="w-full h-9 rounded bg-background border border-border focus:border-[#2962ff] outline-none px-3 text-card-foreground placeholder:text-muted-foreground text-[13px]"
            />
          </label>
          <div>
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1.5">{t("watchlist.color")}</div>
            <div className="grid grid-cols-7 gap-2">
              {LIST_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  data-testid={`list-color-${c.slice(1)}`}
                  onClick={() => setColor(c)}
                  className="w-7 h-7 rounded-full grid place-items-center ring-offset-2 ring-offset-card transition-transform hover:scale-110"
                  style={{ background: c, boxShadow: color === c ? `0 0 0 2px hsl(var(--card)), 0 0 0 4px ${c}` : "none" }}
                >
                  {color === c && <Check size={14} className="text-foreground" />}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => onOpenChange(false)} data-testid="list-name-cancel" className="h-8 px-3 rounded text-[13px] text-muted-foreground hover:bg-accent">
              {t("watchlist.cancel")}
            </button>
            <button type="button" onClick={submit} disabled={!name.trim()} data-testid="list-name-submit" className="h-8 px-4 rounded bg-[#2962ff] hover:bg-[#1e53e5] disabled:opacity-50 text-white text-[13px] font-semibold">
              {mode === "rename" ? t("watchlist.save") : t("watchlist.create")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
