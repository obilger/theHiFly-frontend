import { BACKEND_URL } from "@/lib/backendUrl";
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { displaySymbol, fmtPrice } from "@/lib/format";

const API = `${BACKEND_URL}/api/alerts`;

const beep = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch (_) {}
};

export const useAlerts = (quotes, userId) => {
  const [alerts, setAlerts] = useState([]);
  const prevPrices = useRef({});
  const pending = useRef(new Set());

  const refresh = useCallback(async () => {
    try {
      const res = await axios.get(API);
      if (Array.isArray(res.data)) {
        setAlerts(res.data);
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, userId]);

  const create = useCallback(async (payload) => {
    const { data } = await axios.post(API, payload);
    setAlerts((a) => [data, ...a]);
    const targetStr = data.target && data.target !== "Price" ? data.target + " " : "";
    const condLabel = data.condition === "above" ? "crossing up" : data.condition === "below" ? "crossing down" : "crossing";
    toast.success("Alert created: " + displaySymbol(data.symbol) + " " + targetStr + condLabel + " " + fmtPrice(data.price));
    return data;
  }, []);

  const update = useCallback(async (id, patch) => {
    const { data } = await axios.put(API + "/" + id, patch);
    setAlerts((a) => a.map((x) => (x.id === id ? data : x)));
    return data;
  }, []);

  const remove = useCallback(async (id) => {
    await axios.delete(API + "/" + id);
    setAlerts((a) => a.filter((x) => x.id !== id));
  }, []);

  const reset = useCallback(async (id) => {
    const { data } = await axios.post(API + "/" + id + "/reset");
    setAlerts((a) => a.map((x) => (x.id === id ? data : x)));
  }, []);

  useEffect(() => {
    const fire = async (alert, price) => {
      pending.current.add(alert.id);
      try {
        const { data } = await axios.post(`${API}/${alert.id}/trigger`, { price });
        setAlerts((a) => a.map((x) => (x.id === alert.id ? data : x)));
        beep();
        const direction = price >= (prevPrices.current[alert.symbol] ?? price) ? "crossing up" : "crossing down";
        const msgNote = alert.note || `${displaySymbol(alert.symbol)} ${direction} ${fmtPrice(alert.price)}`;
        toast.warning(`${displaySymbol(alert.symbol)} ${direction} ${fmtPrice(alert.price)}`, {
          description: `Current price: ${fmtPrice(price)}${msgNote ? ` — ${msgNote}` : ""}`,
          duration: 12000,
        });
      } catch (_) {}
      pending.current.delete(alert.id);
    };
    alerts.forEach((al) => {
      const q = quotes[al.symbol];
      if (!q || q.price == null || al.status !== "active" || pending.current.has(al.id)) return;
      const prev = prevPrices.current[al.symbol];
      const cur = q.price;
      if (prev == null) return;
      let crossed = false;
      if (al.condition === "above" || al.condition === "greater") {
        crossed = prev < al.price && cur >= al.price;
      } else if (al.condition === "below" || al.condition === "less") {
        crossed = prev > al.price && cur <= al.price;
      } else {
        crossed = (prev < al.price && cur >= al.price) || (prev > al.price && cur <= al.price);
      }
      if (crossed) fire(al, cur);
    });
    Object.values(quotes).forEach((q) => {
      if (q.price != null) prevPrices.current[q.symbol] = q.price;
    });
  }, [quotes, alerts]);

  return {
    alerts,
    create,
    update,
    remove,
    reset,
    refresh,
    triggeredCount: Array.isArray(alerts) ? alerts.filter((a) => a.status === "triggered").length : 0,
  };
};
