import { fmtPct, fmtChange, fmtPrice } from "@/lib/format";

describe("Extended hours calculations and display logic", () => {
  const quoteExt = {
    symbol: "AAPL",
    type: "EQUITY",
    price: 150.0,
    change: 7.5,
    changePercent: 5.31,
    extPrice: 150.18,
    extChange: 7.68,
    extChangePercent: 5.45,
    extSessionChange: 0.18,
    extSessionChangePercent: 0.12,
    marketState: "POST",
  };

  test("computes extended hours variation for Watchlist row in PRE or POST", () => {
    const isStockOrEtf = quoteExt.type === "EQUITY" || quoteExt.type === "ETF";
    const isExtSession = quoteExt.marketState === "PRE" || quoteExt.marketState === "POST";
    const extSessionPct = quoteExt.extSessionChangePercent ?? quoteExt.extChangePercent;
    const extSessionChg = quoteExt.extSessionChange ?? quoteExt.extChange;
    const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;

    expect(hasExt).toBe(true);
    expect(extSessionPct).toBe(0.12);
    expect(fmtPct(extSessionPct)).toBe("+0,12 %");

    // Ensure it does not equal the full-day change of 5.45%
    expect(extSessionPct).not.toBe(quoteExt.extChangePercent);
    expect(extSessionChg).toBe(0.18);
  });

  test("does not display extended hours variation when marketState is CLOSED", () => {
    const closedQuote = {
      ...quoteExt,
      marketState: "CLOSED",
    };
    const isStockOrEtf = closedQuote.type === "EQUITY" || closedQuote.type === "ETF";
    const isExtSession = closedQuote.marketState === "PRE" || closedQuote.marketState === "POST";
    const extSessionPct = closedQuote.extSessionChangePercent ?? closedQuote.extChangePercent;
    const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;

    expect(hasExt).toBe(false);
    expect(extSessionPct).toBe(0.12);
  });

  test("computes extended hours variation for SymbolDetails", () => {
    const isExtSession = quoteExt.marketState === "PRE" || quoteExt.marketState === "POST";
    const isExt = isExtSession;
    const useExt = isExt && quoteExt.extPrice != null && quoteExt.extPrice !== quoteExt.price;

    const displayPrice = useExt ? quoteExt.extPrice : quoteExt.price;
    const extSessionChg = quoteExt.extSessionChange ?? quoteExt.extChange;
    const extSessionPct = quoteExt.extSessionChangePercent ?? quoteExt.extChangePercent;
    const displayChange = useExt ? extSessionChg : quoteExt.change;
    const displayPct = useExt ? extSessionPct : quoteExt.changePercent;

    expect(useExt).toBe(true);
    expect(displayPrice).toBe(150.18);
    expect(displayChange).toBe(0.18);
    expect(displayPct).toBe(0.12);
    expect(fmtPrice(displayPrice)).toBe("150,18");
    expect(fmtChange(displayChange, displayPrice)).toBe("+0,18");
    expect(fmtPct(displayPct)).toBe("+0,12 %");
  });

  test("falls back gracefully when extSessionChangePercent is not provided", () => {
    const legacyQuote = {
      symbol: "MSFT",
      type: "EQUITY",
      price: 400.0,
      change: 4.0,
      changePercent: 1.0,
      extPrice: 402.0,
      extChange: 6.0,
      extChangePercent: 1.5,
      marketState: "PRE",
    };

    const isStockOrEtf = legacyQuote.type === "EQUITY" || legacyQuote.type === "ETF";
    const isExtSession = legacyQuote.marketState === "PRE" || legacyQuote.marketState === "POST";
    const extSessionPct = legacyQuote.extSessionChangePercent ?? legacyQuote.extChangePercent;
    const extSessionChg = legacyQuote.extSessionChange ?? legacyQuote.extChange;
    const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;

    expect(hasExt).toBe(true);
    expect(extSessionPct).toBe(1.5);
    expect(extSessionChg).toBe(6.0);
  });

  test("disables ext display during REGULAR session", () => {
    const regularQuote = {
      ...quoteExt,
      marketState: "REGULAR",
    };

    const isStockOrEtf = regularQuote.type === "EQUITY" || regularQuote.type === "ETF";
    const isExtSession = regularQuote.marketState === "PRE" || regularQuote.marketState === "POST";
    const extSessionPct = regularQuote.extSessionChangePercent ?? regularQuote.extChangePercent;
    const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;

    expect(hasExt).toBe(false);
  });

  test("disables ext display for non-stock instruments (crypto, forex)", () => {
    const cryptoQuote = {
      ...quoteExt,
      type: "CRYPTOCURRENCY",
      marketState: "REGULAR",
    };

    const isStockOrEtf = cryptoQuote.type === "EQUITY" || cryptoQuote.type === "ETF";
    const isExtSession = cryptoQuote.marketState === "PRE" || cryptoQuote.marketState === "POST";
    const extSessionPct = cryptoQuote.extSessionChangePercent ?? cryptoQuote.extChangePercent;
    const hasExt = isStockOrEtf && isExtSession && extSessionPct != null;

    expect(hasExt).toBe(false);
  });
});
