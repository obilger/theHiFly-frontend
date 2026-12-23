import { BACKEND_URL } from "@/lib/backendUrl";

// Only the application's read-only market endpoints receive preview credentials.
// Never forward them to data providers, third-party URLs, or redirect targets.
const MARKET_ROUTE = /^\/api\/market\/(?:candles|symbol-info|calendar|corporate-events)(?:\?|$)/;

export function fetchMarket(path, { signal, cache } = {}) {
  if (typeof path !== "string" || !MARKET_ROUTE.test(path)) {
    throw new TypeError("Invalid market API path");
  }
  const headers = { "X-Client-App": "thehifly-app" };
  let preview;
  try {
    preview = typeof window !== "undefined" ? window.localStorage.getItem("maintenance_bypass_token") : null;
  } catch {
    // Unavailable storage must not grant maintenance access.
  }
  if (preview) headers["X-Bypass-Token"] = preview;
  return fetch(`${BACKEND_URL}${path}`, {
    headers,
    credentials: "include",
    redirect: "error",
    ...(signal ? { signal } : {}),
    ...(preview || cache ? { cache: preview ? "no-store" : cache } : {}),
  });
}
