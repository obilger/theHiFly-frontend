import axios from "axios";

const BACKEND_URL =
  process.env.REACT_APP_BACKEND_URL || "http://localhost:8000";

const requestPath = (config = {}) => {
  const rawUrl = config.url || "";
  try {
    const url = new URL(rawUrl, config.baseURL || BACKEND_URL);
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
  console.info(`[TradingCharts] Backend API: ${BACKEND_URL}`);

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
          `Backend configuré : ${BACKEND_URL}`
        );
      }
      return Promise.reject(error);
    }
  );
}
