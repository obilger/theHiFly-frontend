import { useEffect, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { searchSymbols } from "@/lib/api";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

export const SymbolSearch = ({ open, onOpenChange, onSelect, onAdd, has }) => {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults([]);
      return undefined;
    }
    const term = q.trim();
    if (!term) {
      setResults([]);
      return undefined;
    }
    setLoading(true);
    const timeout = setTimeout(async () => {
      try {
        setResults(await searchSymbols(term));
      } catch (_) {
        setResults([]);
      }
      setLoading(false);
    }, 250);
    return () => clearTimeout(timeout);
  }, [q, open]);

  const pick = (s) => {
    onSelect(s);
    onOpenChange(false);
    setQ("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 gap-0 bg-[#1e222d] border-[#2a2e39] text-[#d1d4dc] max-w-xl overflow-hidden" data-testid="symbol-search-dialog">
        <DialogTitle className="sr-only">{t("watchlist.searchTitle")}</DialogTitle>
        <div className="flex items-center gap-2 px-4 h-12 border-b border-[#2a2e39]">
          <Search size={16} className="text-[#787b86]" />
          <input
            autoFocus
            data-testid="symbol-search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") pick(results[0]?.symbol || q.trim().toUpperCase());
            }}
            placeholder={t("watchlist.searchPlaceholder")}
            className="flex-1 bg-transparent outline-none text-[14px] placeholder:text-[#787b86]"
          />
          {loading && <Loader2 size={15} className="animate-spin text-[#787b86]" />}
        </div>
        <ul className="max-h-[380px] overflow-y-auto tv-scroll" data-testid="symbol-search-results">
          {!q.trim() && <li className="px-4 py-6 text-[12px] text-[#787b86] text-center">{t("watchlist.searchHint")}</li>}
          {q.trim() && !loading && !results.length && <li className="px-4 py-6 text-[12px] text-[#787b86] text-center">{t("watchlist.noResults")}</li>}
          {results.map((r) => (
            <li
              key={r.symbol}
              data-testid={`search-result-${r.symbol}`}
              onClick={() => pick(r.symbol)}
              className="group flex items-center gap-3 px-4 h-11 hover:bg-[#2a2e39]/60 cursor-pointer"
            >
              <span className="w-24 font-semibold text-[13px] truncate">{displaySymbol(r.symbol)}</span>
              <span className="flex-1 text-[12px] text-[#b2b5be] truncate">{r.name}</span>
              <span className="text-[11px] text-[#787b86] uppercase">{r.type}</span>
              <span className="text-[11px] text-[#787b86] w-20 truncate text-right">{r.exchange}</span>
              <button
                type="button"
                data-testid={`search-add-${r.symbol}`}
                title={t("watchlist.addWatchlistAria")}
                disabled={has(r.symbol)}
                onClick={(e) => {
                  e.stopPropagation();
                  onAdd(r.symbol, r.type);
                  setQ("");
                  setResults([]);
                }}
                className="w-6 h-6 rounded grid place-items-center text-[#787b86] hover:text-[#2962ff] disabled:opacity-30"
              >
                <Plus size={14} />
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
