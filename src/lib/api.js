import { BACKEND_URL } from "@/lib/backendUrl";
import axios from "axios";

const API = `${BACKEND_URL}/api/market`;

export const candleQuery = (params) => ({
  ema: params.ema.join(","),
  rsi_period: params.rsi,
  macd_params: `${params.macd.fast},${params.macd.slow},${params.macd.signal}`,
  ema_source: params.emaSource,
  rsi_source: params.rsiSource,
  macd_source: params.macdSource,
  rsi_ma: params.rsiMa?.enabled ? `${params.rsiMa.type},${params.rsiMa.length}` : "none",
});

export const fetchCandles = (symbol, interval, params) =>
  axios.get(`${API}/candles`, { params: { symbol, interval, ...candleQuery(params) } }).then((r) => r.data);

export const fetchQuotes = (symbols) =>
  axios.get(`${API}/quotes`, { params: { symbols: (Array.isArray(symbols) ? symbols : []).join(",") } }).then((r) => {
    const quotes = r.data?.quotes;
    return Array.isArray(quotes) ? quotes : [];
  });

export const searchSymbols = (q, lang) =>
  axios.get(`${API}/search`, {
    params: { q },
    ...(["fr", "de", "es", "it"].includes(lang) ? { headers: { "Accept-Language": lang } } : {}),
  }).then((r) => r.data.results);

export const fetchNews = (symbol, category = "active", search = "", limit = 30) =>
  axios.get(`${API}/news`, { params: { symbol, category, search, limit } }).then((r) => r.data);
