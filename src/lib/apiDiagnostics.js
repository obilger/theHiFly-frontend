import { BACKEND_URL } from "@/lib/backendUrl";
import axios from "axios";

const requestPath = (config = {}) => {
  const rawUrl = config.url || "";
  try {
    const url = new URL(rawUrl, config.baseURL || BACKEND_URL || window.location.origin);
    // Query strings are intentionally omitted to avoid logging sensitive values.
    return `${url.origin}${url.pathname}`;
  } catch {
    return rawUrl.split("?")[0];
  }
};

if (
  process.env.NODE_ENV === "development" &&
  !axios.__tradingChartsDiagnosticsInstalled
) {
  axios.__tradingChartsDiagnosticsInstalled = true;
  console.info(`[TradingCharts] Backend API: ${BACKEND_URL || "same-origin /api proxy"}`);

  axios.interceptors.request.use((config) => {
    config.__tradingChartsStartedAt = Date.now();
    console.debug(
      `[TradingCharts API] → ${(config.method || "GET").toUpperCase()} ${requestPath(config)}`
    );
    return config;
  });

  axios.interceptors.response.use(
    (response) => {
      const config = response.config || {};
      const elapsed = config.__tradingChartsStartedAt
        ? ` (${Date.now() - config.__tradingChartsStartedAt} ms)`
        : "";
      console.debug(
        `[TradingCharts API] ← ${(config.method || "GET").toUpperCase()} ${requestPath(config)} ${response.status}${elapsed}`
      );
      return response;
    },
    (error) => {
      const config = error.config || {};
      const method = (config.method || "GET").toUpperCase();
      const elapsed = config.__tradingChartsStartedAt
        ? ` (${Date.now() - config.__tradingChartsStartedAt} ms)`
        : "";

      if (error.response) {
        console.error(
          `[TradingCharts API] ✕ ${method} ${requestPath(config)} ${error.response.status}${elapsed}`,
          error.message
        );
      } else {
        console.error(
          `[TradingCharts API] ✕ ${method} ${requestPath(config)} — réseau indisponible ou CORS${elapsed}`,
          error.message,
          `Backend configuré : ${BACKEND_URL || "proxy same-origin"}`
        );
      }
      return Promise.reject(error);
    }
  );
}
