import { useEffect, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { searchSymbols } from "@/lib/api";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

export const SymbolSearch = ({ open, onOpenChange, onSelect, onAdd, has, isMobile = false }) => {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState("All");

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults([]);
      setActiveFilter("All");
      setLoading(false);
      return undefined;
    }

    const term = q.trim();
    if (!term) {
      setResults([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    const timeout = setTimeout(async () => {
      try {
        const matches = await searchSymbols(term);
        if (!cancelled) setResults(Array.isArray(matches) ? matches : []);
      } catch (_) {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [q, open]);

  const filters = ["All", "Equities", "ETFs", "Forex", "Crypto", "Indices", "Futures"];
  const matchesFilter = (result) => {
    if (activeFilter === "All") return true;
    const type = String(result.type || "").toLowerCase();
    const groups = {
      Equities: ["equity", "stock"],
      ETFs: ["etf", "exchange traded fund"],
      Forex: ["currency", "forex"],
      Crypto: ["cryptocurrency", "crypto"],
      Indices: ["index", "indices"],
      Futures: ["future", "futures"],
    };
    return (groups[activeFilter] || []).some((value) => type.includes(value));
  };
  const filteredResults = results.filter(matchesFilter);

  const pick = (s) => {
    onSelect(s);
    onOpenChange(false);
    setQ("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={!isMobile}
        overlayClassName={isMobile ? "bg-black/20" : "bg-transparent"}
        className={`vela-symbol-search fixed left-1/2 flex flex-col -translate-x-1/2 translate-y-0 overflow-hidden border p-0 gap-0 rounded-md bg-background text-foreground border-border shadow-2xl
          ${isMobile
            ? "!top-[calc(env(safe-area-inset-top,0px)+4rem)] w-[calc(100%-20px)] max-w-xl max-h-[min(72vh,560px)]"
            : "!top-1/2 !-translate-y-1/2 w-[min(720px,calc(100vw-48px))] max-h-[min(76vh,640px)]"
          }`}
        data-testid="symbol-search-dialog"
      >
        <DialogTitle className="sr-only">{t("watchlist.searchTitle")}</DialogTitle>

        <div className="flex h-[54px] shrink-0 items-center gap-3 border-b border-border px-4">
          <Search size={17} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
          <input
            autoFocus
            data-testid="symbol-search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filteredResults.length) pick(filteredResults[0].symbol);
            }}
            placeholder="Search"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-normal tracking-[0.01em] text-foreground outline-none placeholder:text-muted-foreground"
          />
          {loading && <Loader2 size={16} className="shrink-0 animate-spin text-muted-foreground" />}

        </div>

        <div
          className={`shrink-0 border-b border-border px-3 py-2 ${isMobile ? "grid grid-cols-4 gap-1.5" : "flex items-center justify-between gap-2 overflow-x-hidden"}` }
          role="tablist"
          aria-label="Search filters"
          data-testid="symbol-search-filters"
        >
          {filters.map((filter) => (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={activeFilter === filter}
              onClick={() => setActiveFilter(filter)}
              className={`min-w-0 rounded px-2 ${isMobile ? "w-full py-2.5 text-[12px]" : "shrink-0 py-2 text-[13px]"} font-medium transition-colors ${activeFilter === filter ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"}` }
            >
              {filter}
            </button>
          ))}
        </div>
        <ul
          className="tv-scroll min-h-0 flex-1 overflow-y-auto divide-y divide-border/60"
          data-testid="symbol-search-results"
        >
          {!q.trim() && (
            <li className="px-4 py-7 text-center text-[12px] text-muted-foreground">
              {t("watchlist.searchHint")}
            </li>
          )}
          {q.trim() && !loading && !filteredResults.length && (
            <li className="px-4 py-7 text-center text-[12px] text-muted-foreground">
              {t("watchlist.noResults")}
            </li>
          )}
          {filteredResults.map((r) => (
            <li
              key={r.symbol}
              data-testid={`search-result-${r.symbol}`}
              onClick={() => pick(r.symbol)}
              className={`group flex min-h-[42px] cursor-pointer items-center gap-3 px-4 transition-colors hover:bg-accent/70
                ${isMobile ? "py-2" : "py-1.5"}`}
            >
              <span className="w-[104px] shrink-0 truncate text-[16px] font-semibold tracking-[0.01em] text-foreground">
                {displaySymbol(r.symbol)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[16px] text-muted-foreground">
                {r.name}
              </span>
              <span className="w-12 shrink-0 text-right text-[16px] uppercase tracking-wide text-muted-foreground">
                {r.type}
              </span>
              <span className="w-[76px] shrink-0 truncate text-right text-[16px] text-muted-foreground">
                {r.exchange}
              </span>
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
                className="grid h-7 w-7 shrink-0 place-items-center rounded text-black transition-colors hover:bg-accent dark:text-white disabled:opacity-30"
              >
                <Plus size={15} strokeWidth={2.5} />
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
};
