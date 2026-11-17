import { useEffect, useRef, useState, useCallback } from "react";
import { fetchNews } from "@/lib/api";

const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export const useNews = (symbol, category = "active", search = "") => {
  const [state, setState] = useState({
    news: [],
    loading: true,
    error: null,
  });

  const requestKey = `${symbol || ""}|${category || ""}|${search || ""}`;
  const keyRef = useRef("");

  const loadNews = useCallback(async (isManualRefetch = false) => {
    const key = requestKey;
    keyRef.current = key;

    if (!isManualRefetch) {
      setState((prev) => ({ ...prev, loading: true, error: null }));
    }

    try {
      const data = await fetchNews(symbol, category, search);
      if (keyRef.current === key) {
        setState({
          news: data?.news || [],
          loading: false,
          error: null,
        });
      }
    } catch (err) {
      if (keyRef.current === key) {
        const msg = err?.response?.data?.detail || "Failed to load news articles.";
        setState((prev) => ({
          ...prev,
          loading: false,
          error: msg,
        }));
      }
    }
  }, [symbol, category, search, requestKey]);

  useEffect(() => {
    loadNews();

    const timer = setInterval(() => {
      loadNews(true);
    }, REFRESH_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [loadNews]);

  return {
    news: state.news,
    loading: state.loading,
    error: state.error,
    refetch: () => loadNews(false),
  };
};
