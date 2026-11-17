import { useEffect, useRef, useState } from "react";
import { candleQuery, fetchCandles } from "@/lib/api";

const REFRESH_MS = 15000;

export const useCandles = (symbol, interval, params) => {
  const paramsKey = JSON.stringify(candleQuery(params));
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const keyRef = useRef("");

  useEffect(() => {
    const key = `${symbol}|${interval}|${paramsKey}`;
    keyRef.current = key;
    let timer;
    setState((s) => ({ ...s, loading: true, error: null }));

    const load = async () => {
      try {
        const data = await fetchCandles(symbol, interval, params);
        if (keyRef.current === key) setState({ data, loading: false, error: null });
      } catch (e) {
        if (keyRef.current === key) {
          const msg = e?.response?.data?.detail || "Impossible de charger les données";
          setState((s) => ({ data: s.data, loading: false, error: msg }));
        }
      }
      if (keyRef.current === key) timer = setTimeout(load, REFRESH_MS);
    };
    load();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, interval, paramsKey]);

  return state;
};
