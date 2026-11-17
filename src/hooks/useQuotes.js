import { useEffect, useState } from "react";
import { fetchQuotes } from "@/lib/api";

const REFRESH_MS = 15000;

export const useQuotes = (symbols) => {
  const safeSymbols = Array.isArray(symbols) ? symbols : [];
  const [quotes, setQuotes] = useState({});
  const [loading, setLoading] = useState(true);
  const key = safeSymbols.join(",");

  useEffect(() => {
    if (!safeSymbols.length) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    let timer;
    const load = async () => {
      try {
        const response = await fetchQuotes(safeSymbols);
        if (cancelled) return;
        const list = Array.isArray(response) ? response : [];
        setQuotes((prev) => {
          const next = { ...prev };
          list.forEach((q) => {
            if (q && !q.error && q.symbol) next[q.symbol] = q;
          });
          return next;
        });
        setLoading(false);
      } catch (_) {
        if (!cancelled) setLoading(false);
      }
      if (!cancelled) timer = setTimeout(load, REFRESH_MS);
    };
    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key]);

  return { quotes, loading };
};
