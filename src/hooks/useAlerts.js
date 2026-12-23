import { BACKEND_URL } from "@/lib/backendUrl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { createGuestAlerts } from "./guestAlerts";
import { toast } from "sonner";
import { displaySymbol, fmtPrice } from "@/lib/format";

const EMPTY_ALERTS = [];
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

export const useAlerts = (quotes, userId, enabled = true) => {
  const owner = useMemo(() => ({ userId, enabled, guest: enabled && !userId ? createGuestAlerts() : null, prices: {}, pending: new Set(), toasts: new Set(), request: 0 }), [userId, enabled]);
  const activeOwner = useRef(null);
  const [snapshot, setSnapshot] = useState(null);
  const alerts = snapshot?.owner === owner ? snapshot.alerts : EMPTY_ALERTS;

  // Hide old data on the first render, and retire in-flight work at commit.
  useLayoutEffect(() => {
    activeOwner.current = owner;
    setSnapshot(null);
    return () => {
      activeOwner.current = null;
      owner.request++;
      owner.toasts.forEach((id) => toast.dismiss(id));
      owner.toasts.clear();
    };
  }, [owner]);

  const setAlerts = useCallback((next) => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    setSnapshot((previous) => activeOwner.current !== owner ? previous : ({
      owner,
      alerts: typeof next === "function" ? next(previous?.owner === owner ? previous.alerts : EMPTY_ALERTS) : next,
    }));
  }, [owner]);

  const refresh = useCallback(async () => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    const request = ++owner.request;
    try {
      const res = owner.guest ? { data: owner.guest.list() } : await axios.get(API);
      if (request === owner.request && Array.isArray(res.data)) {
        setAlerts(res.data);
      }
    } catch (_) {}
  }, [owner, setAlerts]);

  useEffect(() => {
    refresh();
  }, [refresh, userId]);

  const create = useCallback(async (payload) => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    const { data } = owner.guest ? { data: owner.guest.create(payload) } : await axios.post(API, payload);
    if (!owner.enabled || activeOwner.current !== owner) return;
    setAlerts((a) => [data, ...a]);
    const targetStr = data.target && data.target !== "Price" ? data.target + " " : "";
    const condLabel = data.condition === "above" ? "crossing up" : data.condition === "below" ? "crossing down" : "crossing";
    owner.toasts.add(toast.success("Alert created: " + displaySymbol(data.symbol) + " " + targetStr + condLabel + " " + fmtPrice(data.price)));
    return data;
  }, [owner, setAlerts]);

  const update = useCallback(async (id, patch) => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    const { data } = owner.guest ? { data: owner.guest.update(id, patch) } : await axios.put(API + "/" + id, patch);
    if (!owner.enabled || activeOwner.current !== owner) return;
    setAlerts((a) => a.map((x) => (x.id === id ? data : x)));
    return data;
  }, [owner, setAlerts]);

  const remove = useCallback(async (id) => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    if (owner.guest) owner.guest.remove(id);
    else await axios.delete(API + "/" + id);
    if (!owner.enabled || activeOwner.current !== owner) return;
    setAlerts((a) => a.filter((x) => x.id !== id));
  }, [owner, setAlerts]);

  const reset = useCallback(async (id) => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    const { data } = owner.guest ? { data: owner.guest.reset(id) } : await axios.post(API + "/" + id + "/reset");
    if (!owner.enabled || activeOwner.current !== owner) return;
    setAlerts((a) => a.map((x) => (x.id === id ? data : x)));
  }, [owner, setAlerts]);

  useEffect(() => {
    if (!owner.enabled || activeOwner.current !== owner) return;
    const fire = async (alert, price) => {
      owner.pending.add(alert.id);
      try {
        const { data } = owner.guest ? { data: owner.guest.trigger(alert.id, price) } : await axios.post(`${API}/${alert.id}/trigger`, { price });
        if (!owner.enabled || activeOwner.current !== owner) return;
        setAlerts((a) => a.map((x) => (x.id === alert.id ? data : x)));
        beep();
        const direction = price >= (owner.prices[alert.symbol] ?? price) ? "crossing up" : "crossing down";
        const msgNote = alert.note || `${displaySymbol(alert.symbol)} ${direction} ${fmtPrice(alert.price)}`;
        owner.toasts.add(toast.warning(`${displaySymbol(alert.symbol)} ${direction} ${fmtPrice(alert.price)}`, {
          description: `Current price: ${fmtPrice(price)}${msgNote ? ` — ${msgNote}` : ""}`,
          duration: 12000,
        }));
      } catch (_) {
        // Retry on a subsequent crossing.
      } finally {
        owner.pending.delete(alert.id);
      }
    };
    alerts.forEach((al) => {
      const q = quotes[al.symbol];
      if (!q || q.price == null || al.status !== "active" || owner.pending.has(al.id)) return;
      const prev = owner.prices[al.symbol];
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
      if (q.price != null) owner.prices[q.symbol] = q.price;
    });
  }, [quotes, alerts, owner, setAlerts]);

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
