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

describe("YahooFinanceProvider real candle updates", () => {
  const opening = Date.UTC(2026, 11, 14, 15, 30) / 1000;
  const candle = (time, close = 101) => ({ time, open: 100, high: 110, low: 90, close, volume: 420 });
  const reply = (candles) => ({
    ok: true,
    headers: { get: () => "application/json" },
    json: async () => ({ candles }),
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test("a failed live poll leaves the last real candle intact and a later 15m candle still appends", async () => {
    const symbol = "yahoo:TEST";
    const timeframe = "15";
    const yearEnd = Date.UTC(2026, 11, 14, 16, 29);
    jest.spyOn(Date, "now").mockReturnValue(yearEnd);
    const fetch = jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(reply([candle(opening)]))
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(reply([candle(opening), candle(opening + 900, 102)]));
    const provider = new YahooFinanceProvider();
    const displayed = await provider.getBars(symbol, timeframe);
    const appendLikeVela = (bars) => {
      for (const bar of bars) {
        const last = displayed[displayed.length - 1];
        if (last.time < bar.time) displayed.push(bar);
        else if (last.time === bar.time) displayed[displayed.length - 1] = bar;
      }
    };
    appendLikeVela(await provider.getBars(symbol, timeframe, { limit: 2 }));
    expect(displayed.map((bar) => bar.time)).toEqual([opening * 1000]);
    appendLikeVela(await provider.getBars(symbol, timeframe, { limit: 2 }));
    expect(displayed.map((bar) => [bar.time, bar.closeTime, bar.close])).toEqual([
      [opening * 1000, (opening + 900) * 1000, 101],
      [(opening + 900) * 1000, (opening + 1800) * 1000, 102],
    ]);
    expect(fetch).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/market\/candles\?symbol=TEST&interval=15m$/),
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  test("a trailing quote snapshot does not crowd out actual 1m candles", async () => {
    const quote = (time) => ({ time, open: 107, high: 107, low: 107, close: 107, volume: 0 });
    jest.spyOn(global, "fetch")
      .mockResolvedValueOnce(reply([candle(opening), quote(opening + 89)]))
      .mockResolvedValueOnce(reply([
        candle(opening), candle(opening + 60), candle(opening + 120), quote(opening + 219),
      ]))
      .mockResolvedValueOnce(reply([candle(opening), quote(opening + 60)]))
      .mockResolvedValueOnce(reply([candle(opening), candle(opening + 89)]));
    const provider = new YahooFinanceProvider();
    const history = await provider.getBars("TEST", "1");
    const live = await provider.getBars("TEST", "1", { limit: 2 });

    expect(history.map((bar) => bar.time)).toEqual([opening * 1000]);
    expect(live.map((bar) => bar.time)).toEqual([(opening + 60) * 1000, (opening + 120) * 1000]);
    expect(await provider.getBars("TEST", "1")).toHaveLength(2); // aligned zero-volume bar
    expect(await provider.getBars("TEST", "1")).toHaveLength(2); // off-grid but actual OHLCV
  });

  test("honors backfill bounds and limits and emits sorted, unique real bars", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      reply([candle(opening + 2700), candle(opening + 900), candle(opening + 1800),
        candle(opening + 900, 105), candle(opening), { time: opening + 1000, close: 1 }, null])
    );
    const provider = new YahooFinanceProvider();
    const bars = await provider.getBars("TEST", "15m", {
      from: (opening + 900) * 1000,
      to: (opening + 1800) * 1000,
      limit: 2,
    });
    expect(bars.map((bar) => [bar.time, bar.close])).toEqual([
      [(opening + 900) * 1000, 105], [(opening + 1800) * 1000, 101],
    ]);
    const tail = await provider.getBars("TEST", "15m", { limit: 2 });
    expect(tail.map((bar) => bar.time)).toEqual([(opening + 1800) * 1000, (opening + 2700) * 1000]);
  });

  test.each([
    { ok: false },
    { ok: true, headers: { get: () => "text/html" } },
    reply([]),
    reply({ bad: true }),
  ])("returns no bars instead of fabricating prices on a bad or empty response", async (response) => {
    jest.spyOn(global, "fetch").mockResolvedValue(response);
    expect(await new YahooFinanceProvider().getBars("TEST", "15")).toEqual([]);
  });

  test("an unresponsive request is aborted so Vela can poll again", async () => {
    jest.useFakeTimers();
    jest.spyOn(global, "fetch")
      .mockImplementationOnce((_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      }))
      .mockResolvedValueOnce(reply([candle(opening)]));
    const provider = new YahooFinanceProvider();
    const stalled = provider.getBars("TEST", "15");
    jest.advanceTimersByTime(20_000);
    await expect(stalled).resolves.toEqual([]);
    await expect(provider.getBars("TEST", "15")).resolves.toHaveLength(1);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe("YahooFinanceProvider maintenance transport", () => {
  const preview = "synthetic-preview-for-test";
  const opening = Date.UTC(2026, 11, 14, 15, 30) / 1000;
  afterEach(() => {
    localStorage.removeItem("maintenance_bypass_token");
    jest.restoreAllMocks();
  });

  test("a maintenance preview receives real bars and forwards the preview to the market API", async () => {
    localStorage.setItem("maintenance_bypass_token", preview);
    const fetchSpy = jest.spyOn(global, "fetch").mockImplementation(async (_url, options) => {
      if (options.headers["X-Bypass-Token"] !== preview) return { ok: false, status: 503 };
      return {
        ok: true, headers: { get: () => "application/json" },
        json: async () => ({ candles: [{ time: opening, open: 100, high: 110, low: 90, close: 101, volume: 420 }] })
      };
    });
    expect(await new YahooFinanceProvider().getBars("TEST", "15")).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("/api/market/candles?symbol=TEST"),
      expect.objectContaining({ credentials: "include", redirect: "error", cache: "no-store",
        headers: { "X-Client-App": "thehifly-app", "X-Bypass-Token": preview } })
    );
  });

  test("a regular guest cannot obtain bars if maintenance refuses access", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue({ ok: false, status: 503 });
    expect(await new YahooFinanceProvider().getBars("TEST", "15")).toEqual([]);
    expect(fetchSpy).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      headers: { "X-Client-App": "thehifly-app" }
    }));
  });
});
