import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Plus, Search, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { searchSymbols } from "@/lib/api";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";

import { isNativeMobileApp } from "@/lib/nativeBridge";

const filters = ["All", "Equities", "ETFs", "Forex", "Crypto", "Indices", "Futures"];
const focusClass = "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

export const SymbolSearch = ({ open, onOpenChange, onSelect, onAdd, has, isMobile = false, addFromResult = false }) => {
  const { t, lang } = useTranslation();
  const web = !isNativeMobileApp();
  const id = useId();
  const filterRefs = useRef([]);
  const resultRefs = useRef([]);
  const returnFocus = useRef(null);
  const searchInputRef = useRef(null);
  const addsFromResult = addFromResult && !isMobile;
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [activeFilter, setActiveFilter] = useState("All");

  useEffect(() => {
    if (!open) {
      setFailed(false);
      setQ("");
      setResults([]);
      setActiveFilter("All");
      setLoading(false);
      return undefined;
    }

    setFailed(false);
    const term = q.trim();
    if (!term) {
      setResults([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    if (web) setResults([]);
    const timeout = setTimeout(async () => {
      try {
        const matches = await (lang && lang !== "en" ? searchSymbols(term, lang) : searchSymbols(term));
        if (!cancelled) setResults(Array.isArray(matches) ? matches : []);
      } catch (_) {
        if (!cancelled) {
          setResults([]);
          setFailed(web);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [q, open, retry, web, lang]);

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

  const desktopAdd = web && addsFromResult;
  const firstAvailable = desktopAdd ? filteredResults.find((r) => !has(r.symbol)) : filteredResults[0];
  const [focusedSymbol, setFocusedSymbol] = useState(null);

  const pick = (s) => {
    onSelect(s);
    onOpenChange(false);
    setQ("");
  };

  const add = (result) => {
    if (has(result.symbol)) return;
    if (desktopAdd) setFocusedSymbol(null);
    onAdd(result.symbol, result.type);
    setQ("");
    setResults([]);
    if (addsFromResult || web) searchInputRef.current?.focus();
  };

  const activate = (result) => {
    if (addsFromResult) add(result);
    else pick(result.symbol);
  };

  const focusResult = (start, step) => {
    for (let i = start; i >= 0 && i < filteredResults.length; i += step) {
      const button = resultRefs.current[i];
      if (button && !button.disabled) {
        button.focus();
        return;
      }
    }
    if (step < 0) searchInputRef.current?.focus();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={!web && !isMobile}
        aria-describedby={undefined}
        onOpenAutoFocus={web ? (event) => {
          returnFocus.current = document.activeElement;
          event.preventDefault();
          searchInputRef.current?.focus();
        } : undefined}
        onCloseAutoFocus={web ? (event) => {
          event.preventDefault();
          if (returnFocus.current?.isConnected) returnFocus.current.focus();
        } : undefined}
        overlayClassName={`${isMobile ? "bg-black/20" : "bg-transparent"} ${web ? "motion-reduce:!animate-none" : ""}`}
        className={`vela-symbol-search fixed left-1/2 flex flex-col -translate-x-1/2 translate-y-0 overflow-hidden border p-0 gap-0 rounded-md bg-background text-foreground border-border shadow-2xl
          ${isMobile
            ? "!top-[calc(env(safe-area-inset-top,0px)+4rem)] w-[calc(100%-20px)] max-w-xl max-h-[min(72vh,560px)]"
            : "!top-[min(12vh,96px)] !translate-y-0 w-[min(720px,calc(100vw-48px))] max-h-[min(76vh,640px)]"
          } ${web ? "web-symbol-search !max-w-none motion-reduce:!animate-none" : ""}`}
        data-testid="symbol-search-dialog"
      >
        <DialogTitle className="sr-only">{t("watchlist.searchTitle")}</DialogTitle>

        <div className={`flex h-[54px] shrink-0 items-center gap-3 border-b border-border px-4 ${web ? "focus-within:border-ring" : ""}`}>
          <Search size={17} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
          <input
            ref={searchInputRef}
            autoFocus={!web}
            data-testid="symbol-search-input"
            aria-label={web ? t("watchlist.searchTitle") : undefined}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (web && (e.key === "ArrowDown" || e.key === "ArrowUp") && filteredResults.length) {
                e.preventDefault();
                focusResult(e.key === "ArrowDown" ? 0 : filteredResults.length - 1, e.key === "ArrowDown" ? 1 : -1);
              } else if (e.key === "Enter" && filteredResults.length) {
                if (desktopAdd) e.preventDefault();
                if (firstAvailable) activate(firstAvailable);
              }
            }}
            placeholder={t("watchlist.searchShort")}
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-normal tracking-[0.01em] text-foreground outline-none placeholder:text-muted-foreground"
          />
          {loading && <Loader2 aria-hidden="true" size={16} className={`shrink-0 animate-spin text-muted-foreground ${web ? "motion-reduce:animate-none" : ""}`} />}
          {web && !isMobile && <DialogClose aria-label={t("frontendAudit.close")} className={`grid h-8 w-8 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent ${focusClass}`}><X size={16} aria-hidden="true" /></DialogClose>}

        </div>

        <div
          className={`shrink-0 border-b border-border px-3 py-2 ${web ? "flex flex-wrap gap-1.5" : isMobile ? "grid grid-cols-4 gap-1.5" : "flex items-center justify-between gap-2 overflow-x-hidden"}` }
          role="tablist"
          aria-label={t("watchlist.searchFilters")}
          data-testid="symbol-search-filters"
        >
          {filters.map((filter, index) => (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={activeFilter === filter}
              id={web ? `${id}-filter-${filter}` : undefined}
              aria-controls={web ? `${id}-results` : undefined}
              tabIndex={web ? (activeFilter === filter ? 0 : -1) : undefined}
              ref={web ? (element) => { filterRefs.current[index] = element; } : undefined}
              onKeyDown={web ? (e) => {
                const next = {
                  ArrowRight: (index + 1) % filters.length,
                  ArrowLeft: (index - 1 + filters.length) % filters.length,
                  Home: 0,
                  End: filters.length - 1,
                }[e.key];
                if (typeof next !== "number") return;
                e.preventDefault();
                setActiveFilter(filters[next]);
                filterRefs.current[next]?.focus();
              } : undefined}
              onClick={() => setActiveFilter(filter)}
              className={`min-w-0 rounded px-2 ${web ? "shrink-0 py-1.5 sm:py-2" : isMobile ? "w-full py-2.5 text-[12px]" : "shrink-0 py-2 text-[13px]"} font-medium transition-colors ${web ? `web-audit-control ${focusClass}` : ""} ${activeFilter === filter ? `bg-accent text-foreground ${web ? "underline decoration-2 underline-offset-4" : ""}` : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"}` }
            >
              {web ? t(`frontendAudit.searchFilter${filter}`) : filter}
            </button>
          ))}
        </div>
        <div
          id={web ? `${id}-results` : undefined}
          role={web ? "tabpanel" : undefined}
          aria-labelledby={web ? `${id}-filter-${activeFilter}` : undefined}
          className="tv-scroll min-h-0 flex-1 overflow-y-auto"
        >
        {web && <div role="status" className={loading ? "px-4 py-4 text-sm text-muted-foreground" : "sr-only"}>
          {loading ? t("frontendAudit.searchLoading") : q.trim() && !failed && !filteredResults.length ? t("watchlist.noResults") : ""}
        </div>}
        <ul
          className="divide-y divide-border/60"
          aria-busy={web ? loading : undefined}
          data-testid="symbol-search-results"
        >
          {!q.trim() && (
            <li className="px-4 py-7 text-center text-[12px] text-muted-foreground">
              {t("watchlist.searchHint")}
            </li>
          )}
          {web && failed && !loading && (
            <li className="px-4 py-7 text-center text-sm text-foreground">
              <p role="alert">{t("frontendAudit.searchError")}</p>
              <button type="button" onClick={() => { searchInputRef.current?.focus(); setRetry((n) => n + 1); }} className={`mt-2 rounded border border-border px-3 py-1.5 hover:bg-accent ${focusClass}`}>
                {t("frontendAudit.retry")}
              </button>
            </li>
          )}
          {q.trim() && !loading && !failed && !filteredResults.length && (
            <li className="px-4 py-7 text-center text-[12px] text-muted-foreground">
              {t("watchlist.noResults")}
            </li>
          )}
          {filteredResults.map((r, index) => {
            const alreadyAdded = has(r.symbol);
            const highlighted = desktopAdd && r.symbol === (focusedSymbol ?? firstAvailable?.symbol);
            const labels = web ? (
              <>
                <span className="min-w-0 truncate font-semibold text-foreground">{displaySymbol(r.symbol)}</span>
                <span className="min-w-0 truncate text-muted-foreground">{r.name}</span>
                <span className="col-span-2 flex min-w-0 gap-2 pb-0.5 text-xs text-muted-foreground sm:contents">
                  <span className="min-w-0 truncate uppercase sm:text-right">{r.type}</span>
                  <span className="min-w-0 truncate sm:text-right">{r.exchange}</span>
                </span>
              </>
            ) : (
              <>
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
              </>
            );

            return (
              <li
                key={r.symbol}
                data-testid={`search-result-${r.symbol}`}
                onClick={desktopAdd ? (event) => {
                  if (event.target === event.currentTarget) add(r);
                } : web || addsFromResult ? undefined : () => pick(r.symbol)}
                className={`group flex min-h-[42px] items-center gap-3 ${desktopAdd ? "" : "px-4"} transition-colors hover:bg-accent/70 ${highlighted ? "bg-accent/70" : ""}
                  ${addsFromResult ? "" : `cursor-pointer ${isMobile ? "py-2" : "py-1.5"}`}`}
              >
                {web ? (
                  <button
                    type="button"
                    ref={(element) => { resultRefs.current[index] = element; }}
                    disabled={addsFromResult && alreadyAdded}
                    onFocus={desktopAdd ? () => setFocusedSymbol(r.symbol) : undefined}
                    onBlur={desktopAdd ? () => setFocusedSymbol(null) : undefined}
                    onClick={() => activate(r)}
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                      e.preventDefault();
                      const step = e.key === "ArrowDown" ? 1 : -1;
                      focusResult(index + step, step);
                    }}
                    aria-label={`${t(addsFromResult ? "frontendAudit.addSymbol" : "frontendAudit.showSymbol", { symbol: displaySymbol(r.symbol) })}${r.name ? ` · ${r.name}` : ""}`}
                    title={r.name || undefined}
                    className={`web-audit-control grid min-h-[44px] min-w-0 flex-1 grid-cols-[minmax(0,6rem)_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 rounded ${desktopAdd ? "px-4" : "px-1.5"} py-2 text-left enabled:cursor-pointer sm:grid-cols-[minmax(0,6rem)_minmax(0,1fr)_5rem_5.5rem] ${focusClass}`}
                  >
                    {labels}
                  </button>
                ) : addsFromResult ? (
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => add(r)}
                    className="flex min-h-[42px] min-w-0 flex-1 items-center gap-3 py-1.5 text-left enabled:cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {labels}
                  </button>
                ) : labels}
                {!desktopAdd && <button
                  type="button"
                  data-testid={`search-add-${r.symbol}`}
                  title={t("watchlist.addWatchlistAria")}
                  aria-label={web ? t("frontendAudit.addSymbol", { symbol: displaySymbol(r.symbol) }) : undefined}
                  disabled={alreadyAdded}
                  onClick={(e) => {
                    e.stopPropagation();
                    add(r);
                  }}
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded text-black transition-colors hover:bg-accent dark:text-white disabled:opacity-30 ${web ? `!h-9 !w-9 ${focusClass}` : ""}`}
                >
                  <Plus size={15} strokeWidth={2.5} />
                </button>}
              </li>
            );
          })}
        </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
};
