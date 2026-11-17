import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/lib/apiDiagnostics";
import "@/index.css";
import App from "@/App";

// Suppress benign ResizeObserver loop notifications from triggering Webpack Dev Server error overlay
if (typeof window !== "undefined") {
  const isResizeObserverError = (msg) =>
    typeof msg === "string" &&
    (msg.includes("ResizeObserver loop completed with undelivered notifications") ||
      msg.includes("ResizeObserver loop limit exceeded"));

  window.addEventListener(
    "error",
    (e) => {
      const msg = e?.message || e?.error?.message;
      if (isResizeObserverError(msg)) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true
  );

  window.addEventListener(
    "unhandledrejection",
    (e) => {
      const msg = e?.reason?.message || (typeof e?.reason === "string" ? e.reason : "");
      if (isResizeObserverError(msg)) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
