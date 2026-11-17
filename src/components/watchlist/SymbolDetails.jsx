import { displaySymbol, fmtChange, fmtPct, fmtPrice } from "@/lib/format";
import { C } from "@/lib/chartTheme";
import { useTranslation } from "@/i18n/LanguageContext";

export const SymbolDetails = ({ symbol, meta, quote, showExtHours = false }) => {
  const { t } = useTranslation();
  // Extended hours data applies outside regular session (PRE, POST, CLOSED)
  const isExtSession = quote?.marketState !== "REGULAR";
  const isExt = showExtHours && isExtSession;
  const useExt = isExt && quote?.extPrice != null && quote.extPrice !== quote.price;

  const displayPrice = useExt ? quote.extPrice : (quote?.price ?? meta?.price);
  const extSessionChg = quote?.extSessionChange ?? quote?.extChange;
  const extSessionPct = quote?.extSessionChangePercent ?? quote?.extChangePercent;
  const displayChange = useExt ? extSessionChg : quote?.change;
  const displayPct = useExt ? extSessionPct : quote?.changePercent;

  const color = displayChange == null ? "#787b86" : displayChange >= 0 ? C.up : C.down;
  const name = meta?.name || quote?.name;
  const exchange = meta?.exchange || quote?.exchange;
  const type = meta?.type || quote?.type;

  return (
    <div className="shrink-0 p-2.5 space-y-1.5 bg-background text-foreground" data-testid="symbol-details">
      <div>
        <div className="flex items-baseline gap-1.5 truncate">
          <span className="text-[15px] font-bold text-foreground" data-testid="details-symbol">{displaySymbol(symbol)}</span>
          {name && <span className="text-[11px] text-muted-foreground truncate">{name}</span>}
        </div>
        {(exchange || type) && (
          <div className="text-[10px] text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <span>{exchange ? exchange : ""}{exchange && type ? " · " : ""}{type ? type : ""}</span>
            {useExt && (
              <span className="px-1 py-0.2 rounded bg-[#2962ff]/20 text-[#2962ff] text-[9px] font-semibold">
                EXT {quote?.marketState ? `(${quote.marketState})` : ""}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className="text-[20px] font-semibold text-foreground tabular-nums leading-none" data-testid="details-price">{fmtPrice(displayPrice)}</span>
        <span className="text-[11px] text-muted-foreground">{meta?.currency || quote?.currency || "USD"}</span>
        <span className="text-[12px] font-medium tabular-nums" style={{ color }} data-testid="details-change">
          {fmtChange(displayChange, displayPrice)} ({fmtPct(displayPct)})
        </span>
      </div>
      {useExt && quote?.price != null && (
        <div className="text-[10px] text-muted-foreground tabular-nums">
          {t("watchlist.regular")}: <span className="text-foreground font-medium">{fmtPrice(quote.price)}</span> ({fmtChange(quote.change, quote.price)} {fmtPct(quote.changePercent)})
        </div>
      )}
    </div>
  );
};
