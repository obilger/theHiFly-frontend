// API requests stay on the frontend origin during development. CRACO proxies
// /api to the LAN backend, which also works when this frontend is served over HTTPS.
export const BACKEND_URL =
  process.env.NODE_ENV === "development"
    ? ""
    : process.env.REACT_APP_BACKEND_URL || "";
