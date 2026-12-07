import { YahooFinanceProvider } from "./YahooFinanceProvider";

describe("YahooFinanceProvider listing metadata", () => {
  test("declares Euronext as the listing venue for known Euronext symbols", async () => {
    const provider = new YahooFinanceProvider(["SOI.PA", "BNP.PA"]);
    const symbols = await provider.listSymbols();

    expect(symbols.find((item) => item.ticker === "SOI.PA")).toMatchObject({
      ticker: "SOI.PA",
      type: "stock",
      prefix: "EURONEXT",
    });
    expect(symbols.find((item) => item.ticker === "BNP.PA")).toMatchObject({
      ticker: "BNP.PA",
      type: "stock",
      prefix: "EURONEXT",
    });
  });

  test("updates the known listing symbols without duplicating built-in entries", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ ticker: "AAPL", description: "Apple Inc.", exchange: "NasdaqGS", type: "equity" }),
    });
    try {
      const provider = new YahooFinanceProvider(["AAPL"]);
      expect(provider.setSymbols(["AAPL", "AIR.PA"])).toBe(true);
      expect(provider.setSymbols(["AAPL", "AIR.PA"])).toBe(false);

      const symbols = await provider.listSymbols();

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/market\/symbol-info\?symbol=AAPL$/),
        expect.objectContaining({ headers: { "X-Client-App": "thehifly-app" } })
      );
      expect(symbols.filter((item) => item.ticker === "AAPL")).toEqual([
        expect.objectContaining({ prefix: "NASDAQ" }),
      ]);
      expect(symbols.find((item) => item.ticker === "AIR.PA")?.prefix).toBe("EURONEXT");
    } finally {
      fetchSpy.mockRestore();
    }
  });
  test.each([
    [{ exchange: "Tokyo Stock Exchange", calendar_mic: "XTKS" }, "TSE"],
    [{ exchange: "Hong Kong Stock Exchange", calendar_mic: "XHKG" }, "HKEX"],
    [{ exchange: "Shanghai Stock Exchange", calendar_mic: "XSHG" }, "SSE"],
    [{ exchange: "Shenzhen Stock Exchange", calendar_mic: "XSHE" }, "SZSE"],
    [{ exchange: "Korea Exchange", calendar_mic: "XKRX" }, "KRX"],
    [{ exchange: "Singapore Exchange", calendar_mic: "XSES" }, "SGX"],
    [{ exchange: "Taiwan Stock Exchange", calendar_mic: "XTAI" }, "TWSE"],
    [{ exchange: "Taipei Exchange", calendar_mic: "ROCO" }, "TPEX"],
    [{ exchange: "National Stock Exchange of India", calendar_mic: "XNSE" }, "NSE"],
    [{ exchange: "BSE Limited", calendar_mic: "XBOM" }, "BSE"],
    [{ exchange: "Australian Securities Exchange", calendar_mic: "XASX" }, "ASX"],
    [{ exchange: "Indonesia Stock Exchange", calendar_mic: "XIDX" }, "IDX"],
    [{ exchange: "Bursa Malaysia", calendar_mic: "XKLS" }, "BURSA"],
    [{ exchange: "Stock Exchange of Thailand", calendar_mic: "XBKK" }, "SET"],
    [{ exchange: "Philippine Stock Exchange", calendar_mic: "XPHS" }, "PSE"],
  ])("maps international venue metadata to %s", (info, expectedPrefix) => {
    const provider = new YahooFinanceProvider();
    expect(provider.getListingPrefix(info)).toBe(expectedPrefix);
  });

  test("resolves the actual listing venue for symbols not in the built-in list", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        ticker: "NOW",
        description: "ServiceNow, Inc.",
        exchange: "NasdaqGS",
        type: "equity",
      }),
    });
    try {
      const provider = new YahooFinanceProvider(["NOW"]);
      const symbols = await provider.listSymbols();

      expect(symbols.find((item) => item.ticker === "NOW")).toMatchObject({
        ticker: "NOW",
        description: "ServiceNow, Inc.",
        prefix: "NASDAQ",
      });
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/api/market/symbol-info?symbol=NOW"),
        expect.any(Object)
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

});