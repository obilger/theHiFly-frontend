import { BACKEND_URL } from "@/lib/backendUrl";

const CANDLES_TIMEOUT_MS = 20_000;
const MINUTE_MS = 60_000;
const BAR_DURATION_MS = {
  "1m": MINUTE_MS,
  "5m": 5 * MINUTE_MS,
  "15m": 15 * MINUTE_MS,
  "30m": 30 * MINUTE_MS,
  "1h": 60 * MINUTE_MS,
  "4h": 240 * MINUTE_MS,
  "1D": 1440 * MINUTE_MS,
  "1W": 7 * 1440 * MINUTE_MS,
};

const nextBarTime = (time, interval) => {
  if (interval === "1M") {
    const date = new Date(time);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  }
  return time + BAR_DURATION_MS[interval];
};

/**
 * Custom DataProvider for LuxAlgo Vela Workspace fetching data from Yahoo Finance via backend API.
 */
export class YahooFinanceProvider {
  constructor(symbols = []) {
    this.knownSymbols = [];
    this.symbolInfoRequests = new Map();
    this.setSymbols(symbols);
  }

  // Vela builds its listing-venue index from listSymbols(). Keep it aligned with
  // the symbols currently available in the chart (active symbol, watchlists, alerts).
  setSymbols(symbols = []) {
    const normalized = [...new Set(
      (Array.isArray(symbols) ? symbols : [])
        .filter((value) => typeof value === "string")
        .map((value) => value.trim().split(":").pop())
        .filter(Boolean)
    )];
    if (normalized.join("\\0") === this.knownSymbols.join("\\0")) return false;
    this.knownSymbols = normalized;
    return true;
  }

  info() {
    return {
      name: "yahoo",
      displayName: "Yahoo Finance",
      requiresApiKey: false,
      supportedTimeframes: ["1m", "5m", "15m", "30m", "60", "D", "W", "M"],
      capabilities: {
        enumerate: true,
        stream: false,
        symbolInfo: true,
      },
    };
  }

  async listSymbols() {
    // Vela still uses listSymbols() for listing-prefix metadata, but symbol
    // discovery is handled by TradingCharts' Yahoo-backed SymbolSearch component.
    // Keep this list limited to symbols currently used by the chart; never expose
    // a small, misleading hard-coded sample as if it were Yahoo's full catalogue.
    const symbols = [];
    const knownTickers = new Set();
    for (const ticker of this.knownSymbols) {
      const normalizedTicker = ticker.toUpperCase();
      if (knownTickers.has(normalizedTicker)) continue;

      // Yahoo suffixes are authoritative for these Euronext listings and avoid
      // an unnecessary metadata round trip.
      if (/\.(PA|AS|BR|LS)$/i.test(ticker)) {
        symbols.push({ ticker, description: ticker, type: "stock", prefix: "EURONEXT" });
        knownTickers.add(normalizedTicker);
        continue;
      }

      try {
        const info = await this.fetchSymbolMetadata(ticker);
        const prefix = this.getListingPrefix(info);
        if (!prefix) continue;
        symbols.push({
          ticker,
          description: info.description || info.shortName || ticker,
          type: info.type || "stock",
          prefix,
        });
        knownTickers.add(normalizedTicker);
      } catch (error) {
        console.warn("YahooFinanceProvider listing metadata unavailable:", ticker, error);
      }
    }

    return symbols;
  }

  getListingPrefix(info) {
    const exchange = String(info?.exchange || info?.exchangeName || "").trim().toUpperCase();
    const mic = String(info?.calendar_mic || "").trim().toUpperCase();

    if (/NASDAQ|NASD/.test(exchange)) return "NASDAQ";
    if (/NYSE|NEW YORK STOCK EXCHANGE/.test(exchange)) return "NYSE";
    if (/EURONEXT|PARIS|AMSTERDAM|BRUSSELS|LISBON/.test(exchange) || ["XPAR", "XAMS", "XBRU", "XLIS"].includes(mic)) return "EURONEXT";
    if (/LONDON STOCK EXCHANGE|LONDON/.test(exchange) || mic === "XLON") return "LSE";
    if (/XETRA|FRANKFURT/.test(exchange) || ["XETR", "XFRA"].includes(mic)) return "XETRA";
    if (/SIX SWISS|SWISS EXCHANGE/.test(exchange) || mic === "XSWX") return "SIX";
    if (/TOKYO STOCK EXCHANGE|TOKYO PRO/.test(exchange) || ["XTKS", "XOSE", "XNGO"].includes(mic)) return "TSE";
    if (/HONG KONG STOCK EXCHANGE|HKEX/.test(exchange) || mic === "XHKG") return "HKEX";
    if (/SHANGHAI STOCK EXCHANGE/.test(exchange) || mic === "XSHG") return "SSE";
    if (/SHENZHEN STOCK EXCHANGE/.test(exchange) || mic === "XSHE") return "SZSE";
    if (/KOREA EXCHANGE|KOSPI|KOSDAQ/.test(exchange) || mic === "XKRX") return "KRX";
    if (/SINGAPORE EXCHANGE|SGX/.test(exchange) || mic === "XSES") return "SGX";
    if (/TAIWAN STOCK EXCHANGE/.test(exchange) || mic === "XTAI") return "TWSE";
    if (/TAIPEI EXCHANGE/.test(exchange) || mic === "ROCO") return "TPEX";
    if (/NATIONAL STOCK EXCHANGE OF INDIA|NSE INDIA/.test(exchange) || mic === "XNSE") return "NSE";
    if (/BSE LIMITED|BOMBAY STOCK EXCHANGE/.test(exchange) || mic === "XBOM") return "BSE";
    if (/AUSTRALIAN SECURITIES EXCHANGE|ASX/.test(exchange) || mic === "XASX") return "ASX";
    if (/INDONESIA STOCK EXCHANGE/.test(exchange) || mic === "XIDX") return "IDX";
    if (/BURSA MALAYSIA|KUALA LUMPUR/.test(exchange) || mic === "XKLS") return "BURSA";
    if (/STOCK EXCHANGE OF THAILAND|THAILAND/.test(exchange) || mic === "XBKK") return "SET";
    if (/PHILIPPINE STOCK EXCHANGE/.test(exchange) || mic === "XPHS") return "PSE";
    if (/TORONTO STOCK EXCHANGE/.test(exchange) || mic === "XTSE") return "TSX";
    return undefined;
  }

  async fetchSymbolMetadata(ticker) {
    const key = String(ticker || "").trim().toUpperCase();
    if (!key) return null;
    if (this.symbolInfoRequests.has(key)) return this.symbolInfoRequests.get(key);

    const request = fetch(
      `${BACKEND_URL}/api/market/symbol-info?symbol=${encodeURIComponent(ticker)}`,
      { headers: { "X-Client-App": "thehifly-app" } }
    ).then((response) => {
      if (!response.ok) throw new Error(`Symbol info request failed (${response.status})`);
      return response.json();
    }).finally(() => {
      this.symbolInfoRequests.delete(key);
    });

    this.symbolInfoRequests.set(key, request);
    return request;
  }

  /**
   * Map Vela timeframe string to Backend interval string
   */
  mapTimeframe(tf) {
    if (tf === "D" || tf === "1D") return "1D";
    if (tf === "W" || tf === "1W") return "1W";
    if (tf === "M" || tf === "1M") return "1M";
    if (tf === "60" || tf === "1h" || tf === "60m") return "1h";
    if (tf === "240" || tf === "4h") return "4h";
    if (tf === "30" || tf === "30m") return "30m";
    if (tf === "15" || tf === "15m") return "15m";
    if (tf === "5" || tf === "5m") return "5m";
    if (tf === "1" || tf === "1m") return "1m";
    return "1h";
  }

  async getBars(ticker, timeframe, range = {}) {
    const cleanTicker = ticker.replace(/^yahoo:/i, "");
    const interval = this.mapTimeframe(timeframe);
    const url = `${BACKEND_URL}/api/market/candles?symbol=${encodeURIComponent(cleanTicker)}&interval=${interval}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CANDLES_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        headers: { "X-Client-App": "thehifly-app" },
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return [];
      const data = await response.json();
      if (!Array.isArray(data?.candles)) return [];

      const byTime = new Map();
      for (const candle of data.candles) {
        if (!candle || ![candle.time, candle.open, candle.high, candle.low, candle.close].every(Number.isFinite)) {
          continue;
        }
        const time = candle.time < 1e11 ? candle.time * 1000 : candle.time;
        const closeTime = nextBarTime(time, interval);
        if (time <= 0 || !Number.isFinite(closeTime)) continue;

        byTime.set(time, {
          time,
          openTime: time,
          closeTime,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: Number.isFinite(candle.volume) ? candle.volume : 0,
        });
      }
      const bars = [...byTime.values()].sort((first, second) => first.time - second.time);
      const last = bars[bars.length - 1];
      const previous = bars[bars.length - 2];
      // Yahoo can append a quote snapshot at a non-minute timestamp. It is not
      // an OHLCV bar: sending it to Vela would make the actual candle for the
      // same minute look older, so the live renderer would discard that candle.
      if ((interval.endsWith("m") || interval.endsWith("h")) && previous &&
          previous.time % MINUTE_MS === 0 && last.time % MINUTE_MS !== 0 &&
          last.volume === 0 && last.open === last.high &&
          last.open === last.low && last.open === last.close) {
        bars.pop();
      }
      const inRange = bars.filter(({ time }) =>
        (!Number.isFinite(range.from) || time >= range.from) &&
        (!Number.isFinite(range.to) || time <= range.to)
      );
      return Number.isInteger(range.limit) && range.limit > 0 ? inRange.slice(-range.limit) : inRange;
    } catch {
      // Vela keeps the last confirmed series on live polls with no data. Fake
      // bars can advance its latest timestamp and cause it to discard real ticks.
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  async getSymbolInfo(ticker) {
    const cleanTicker = ticker.replace(/^yahoo:/i, "");
    try {
      const info = await this.fetchSymbolMetadata(cleanTicker);
      if (!info) throw new Error("Symbol info response is empty");
      return {
        ...info,
        ticker: cleanTicker,
        exchange: info.exchange || info.exchangeName,
        minmov: 1,
        pricescale: 100,
        has_intraday: true,
      };
    } catch (error) {
      console.warn("YahooFinanceProvider symbol info unavailable:", error);
      // Do not claim that an unknown instrument trades 24/7. Without exchange
      // metadata Vela should not display a misleading permanent Market Open.
      return {
        ticker: cleanTicker,
        description: cleanTicker,
        timezone: "Etc/UTC",
        minmov: 1,
        pricescale: 100,
        has_intraday: true,
      };
    }
  }

  async getCalendar(ticker, range) {
    const cleanTicker = ticker.replace(/^yahoo:/i, "");
    try {
      // Continuous instruments (notably crypto) intentionally have no calendar.
      const infoResponse = await fetch(
        `${BACKEND_URL}/api/market/symbol-info?symbol=${encodeURIComponent(cleanTicker)}`,
        { headers: { "X-Client-App": "thehifly-app" } }
      );
      if (infoResponse.ok) {
        const info = await infoResponse.json();
        if (info.session === "24x7" || info.calendar_supported === false) return undefined;
      }
      // Vela's calendar is the source of truth for market status and holidays.
      const to = Number.isFinite(range?.to) ? range.to : Date.now();
      const from = Number.isFinite(range?.from) ? range.from : to - 7 * 24 * 60 * 60 * 1000;
      const params = new URLSearchParams({
        symbol: cleanTicker,
        from: String(Math.floor(from / 1000)),
        to: String(Math.floor(to / 1000)),
        session: range?.session || "regular",
      });
      const response = await fetch(`${BACKEND_URL}/api/market/calendar?${params}`, {
        headers: { "X-Client-App": "thehifly-app" },
      });
      if (!response.ok) throw new Error(`Market calendar request failed (${response.status})`);
      const data = await response.json();
      if (data.supported === false || data.continuous) return undefined;
      return Array.isArray(data.windows) ? data.windows : [];
    } catch (error) {
      console.warn("YahooFinanceProvider calendar unavailable:", error);
      // Do not turn a provider/network failure into a false Market Holiday.
      return undefined;
    }
  }
}
