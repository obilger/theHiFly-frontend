import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

const USER_API = `${process.env.REACT_APP_BACKEND_URL}/api/user/watchlists`;

const KEY = "tv-clone-watchlists-v2";
const OLD_KEY = "tv-clone-watchlist-v1";
const EXT_HOURS_KEY = "tv-clone-ext-hours-v1";

export const LIST_COLORS = [
  "#f23645",
  "#ff9800",
  "#ffeb3b",
  "#089981",
  "#2962ff",
  "#9c27b0",
  "#787b86",
  "#e91e63",
  "#673ab7",
  "#3f51b5",
  "#00bcd4",
  "#009688",
  "#8bc34a",
  "#ff5722",
];

export const coalesceSections = (sections) => {
  if (!sections || !sections.length) return [];
  const result = [];
  for (const sec of sections) {
    if (result.length > 0 && result[result.length - 1].title === "" && sec.title === "") {
      const prev = result[result.length - 1];
      const mergedSymbols = [...prev.symbols];
      for (const sym of sec.symbols) {
        if (!mergedSymbols.includes(sym)) mergedSymbols.push(sym);
      }
      result[result.length - 1] = { ...prev, symbols: mergedSymbols };
    } else {
      result.push(sec);
    }
  }
  return result;
};

export const DEFAULT_WATCHLIST = [
  { title: "Crypto", symbols: ["BTC-USD", "ETH-USD", "SOL-USD", "BNB-USD", "XRP-USD"] },
  { title: "Stocks", symbols: ["AAPL", "IBKR", "MSFT", "NVDA", "TSLA", "AMZN", "GOOGL", "META"] },
  { title: "Forex", symbols: ["EURUSD=X", "GBPUSD=X", "USDJPY=X", "USDCHF=X"] },
  { title: "Indices", symbols: ["^GSPC", "^NDX", "^DJI", "^FCHI", "^GDAXI"] },
  { title: "Commodities", symbols: ["GC=F", "SI=F", "CL=F"] },
];

const uid = () => Math.random().toString(36).slice(2, 10);

const defaultState = (mainSections) => ({
  activeId: "main",
  lists: [
    { id: "main", name: "Main List", color: "#f23645", sections: mainSections },
    { id: uid(), name: "Crypto", color: "#ff9800", sections: [{ title: "Crypto", symbols: ["BTC-USD", "ETH-USD", "SOL-USD", "ADA-USD", "DOGE-USD", "AVAX-USD"] }] },
    { id: uid(), name: "US Stocks", color: "#2962ff", sections: [{ title: "Stocks", symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "IBKR", "JPM", "NFLX"] }] },
  ],
});

const load = () => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.lists?.length) return parsed;
    }
    const old = localStorage.getItem(OLD_KEY);
    return defaultState(old ? JSON.parse(old) : DEFAULT_WATCHLIST);
  } catch (_) {
    return defaultState(DEFAULT_WATCHLIST);
  }
};

export const useWatchlist = (user, onRequireAuth) => {
  const [state, setState] = useState(load);
  const [showExtHours, setShowExtHours] = useState(() => {
    try {
      return localStorage.getItem(EXT_HOURS_KEY) === "true";
    } catch (_) {
      return false;
    }
  });

  const toggleExtHours = useCallback(() => {
    setShowExtHours((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(EXT_HOURS_KEY, String(next));
      } catch (_) {}
      return next;
    });
  }, []);

  const userId = user?.user_id || null;
  const syncedFor = useRef(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!userId) {
      if (syncedFor.current) {
        syncedFor.current = null;
        setState(load());
      }
      return undefined;
    }
    if (syncedFor.current === userId) return undefined;
    let cancelled = false;
    setSyncing(true);
    (async () => {
      try {
        const { data } = await axios.get(USER_API);
        if (cancelled) return;
        if (data.state?.lists?.length) setState(data.state);
        else await axios.put(USER_API, { state });
        syncedFor.current = userId;
      } catch (_) {}
      if (!cancelled) setSyncing(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      localStorage.setItem(KEY, JSON.stringify(state));
      return undefined;
    }
    if (syncedFor.current !== userId) return undefined;
    const t = setTimeout(() => axios.put(USER_API, { state }).catch(() => {}), 800);
    return () => clearTimeout(t);
  }, [state, userId]);

  const active = state.lists.find((l) => l.id === state.activeId) || state.lists[0];
  const allSymbols = useMemo(() => active.sections.flatMap((s) => s.symbols), [active]);

  const updateList = useCallback((id, fn) => {
    setState((st) => ({ ...st, lists: st.lists.map((l) => (l.id === id ? fn(l) : l)) }));
  }, []);

  const checkAuth = useCallback(() => {
    if (!userId) {
      if (onRequireAuth) onRequireAuth("Please log in to your profile to modify watchlists.");
      return false;
    }
    return true;
  }, [userId, onRequireAuth]);

  const add = useCallback((symbol, targetSectionTitle, insertIndex) => {
    if (!checkAuth()) return;
    updateList(active.id, (l) => {
      if (l.sections.some((s) => s.symbols.includes(symbol))) return l;

      const sections = l.sections || [];
      if (sections.length === 0) {
        return { ...l, sections: [{ title: "", symbols: [symbol] }] };
      }

      if (targetSectionTitle !== undefined && targetSectionTitle !== null) {
        const secIdx = sections.findIndex((s) => s.title === targetSectionTitle);
        if (secIdx !== -1) {
          const sec = sections[secIdx];
          const symbols = [...sec.symbols];
          if (insertIndex != null && insertIndex >= 0 && insertIndex <= symbols.length) {
            symbols.splice(insertIndex, 0, symbol);
          } else {
            symbols.push(symbol);
          }
          const newSections = [...sections];
          newSections[secIdx] = { ...sec, symbols };
          return { ...l, sections: coalesceSections(newSections) };
        }
      }

      const lastIdx = sections.length - 1;
      const lastSec = sections[lastIdx];
      const newSections = [...sections];
      newSections[lastIdx] = { ...lastSec, symbols: [...lastSec.symbols, symbol] };
      return { ...l, sections: coalesceSections(newSections) };
    });
  }, [active.id, updateList, checkAuth]);

  const remove = useCallback((symbol) => {
    if (!checkAuth()) return;
    updateList(active.id, (l) => ({ ...l, sections: coalesceSections(l.sections.map((s) => ({ ...s, symbols: s.symbols.filter((x) => x !== symbol) }))) }));
  }, [active.id, updateList, checkAuth]);

  const addSection = useCallback((title, targetSectionTitle, symbolIndex) => {
    if (!checkAuth()) return;
    const cleanTitle = typeof title === "string" && title.trim() ? title.trim() : "";
    updateList(active.id, (l) => {
      let secName = cleanTitle || "New Section";
      let count = 1;
      while (l.sections.some((s) => s.title === secName)) {
        count += 1;
        secName = cleanTitle ? `${cleanTitle} ${count}` : `New Section ${count}`;
      }

      if (targetSectionTitle === undefined || targetSectionTitle === null || symbolIndex == null) {
        return {
          ...l,
          sections: coalesceSections([...l.sections, { title: secName, symbols: [] }]),
        };
      }

      const secIdx = l.sections.findIndex((s) => s.title === targetSectionTitle);
      if (secIdx === -1) {
        return {
          ...l,
          sections: coalesceSections([...l.sections, { title: secName, symbols: [] }]),
        };
      }

      const targetSec = l.sections[secIdx];
      const headSymbols = targetSec.symbols.slice(0, symbolIndex);
      const tailSymbols = targetSec.symbols.slice(symbolIndex);

      const newSections = [...l.sections];
      newSections[secIdx] = { ...targetSec, symbols: headSymbols };
      newSections.splice(secIdx + 1, 0, { title: secName, symbols: tailSymbols });

      return {
        ...l,
        sections: coalesceSections(newSections),
      };
    });
  }, [active.id, updateList, checkAuth]);

  const deleteSection = useCallback((sectionTitle) => {
    if (!checkAuth()) return;
    updateList(active.id, (l) => {
      const idx = l.sections.findIndex((s) => s.title === sectionTitle);
      if (idx === -1) return l;

      const targetSec = l.sections[idx];
      const symbolsToKeep = targetSec.symbols || [];

      if (symbolsToKeep.length === 0) {
        return {
          ...l,
          sections: coalesceSections(l.sections.filter((s) => s.title !== sectionTitle)),
        };
      }

      if (idx > 0) {
        const prevSec = l.sections[idx - 1];
        const mergedSymbols = [...prevSec.symbols];
        for (const sym of symbolsToKeep) {
          if (!mergedSymbols.includes(sym)) mergedSymbols.push(sym);
        }
        const newSections = l.sections.filter((s) => s.title !== sectionTitle);
        newSections[idx - 1] = { ...prevSec, symbols: mergedSymbols };
        return {
          ...l,
          sections: coalesceSections(newSections),
        };
      }

      const remainingSections = l.sections.filter((s) => s.title !== sectionTitle);
      if (remainingSections.length > 0 && remainingSections[0].title === "") {
        const nextSec = remainingSections[0];
        const mergedSymbols = [...symbolsToKeep];
        for (const sym of nextSec.symbols) {
          if (!mergedSymbols.includes(sym)) mergedSymbols.push(sym);
        }
        remainingSections[0] = { ...nextSec, symbols: mergedSymbols };
        return {
          ...l,
          sections: coalesceSections(remainingSections),
        };
      }

      return {
        ...l,
        sections: coalesceSections([{ title: "", symbols: symbolsToKeep }, ...remainingSections]),
      };
    });
  }, [active.id, updateList, checkAuth]);

  const renameSection = useCallback((oldTitle, newTitle) => {
    if (!checkAuth()) return;
    const cleanTitle = typeof newTitle === "string" ? newTitle.trim() : "";
    if (!cleanTitle || oldTitle === cleanTitle) return;
    updateList(active.id, (l) => {
      if (l.sections.some((s) => s.title === cleanTitle)) return l;
      return {
        ...l,
        sections: l.sections.map((s) => (s.title === oldTitle ? { ...s, title: cleanTitle } : s)),
      };
    });
  }, [active.id, updateList, checkAuth]);

  const moveSymbol = useCallback((symbol, sectionTitle, index) => {
    if (!checkAuth()) return;
    updateList(active.id, (l) => {
      const from = l.sections.find((s) => s.symbols.includes(symbol));
      if (!from) return l;
      let sections = l.sections.map((s) => ({ ...s, symbols: s.symbols.filter((x) => x !== symbol) }));
      if (!sections.some((s) => s.title === sectionTitle)) sections = [...sections, { title: sectionTitle, symbols: [] }];
      return {
        ...l,
        sections: coalesceSections(sections.map((s) => {
          if (s.title !== sectionTitle) return s;
          const symbols = [...s.symbols];
          symbols.splice(index == null ? symbols.length : Math.min(index, symbols.length), 0, symbol);
          return { ...s, symbols };
        })),
      };
    });
  }, [active.id, updateList, checkAuth]);

  const addToList = useCallback((symbol, targetId) => {
    if (!checkAuth()) return;
    setState((st) => {
      const target = st.lists.find((l) => l.id === targetId);
      if (!target) return st;
      if (target.sections.some((s) => s.symbols.includes(symbol))) return st;
      return {
        ...st,
        lists: st.lists.map((l) => {
          if (l.id !== target.id) return l;
          if (!l.sections || l.sections.length === 0) {
            return { ...l, sections: [{ title: "", symbols: [symbol] }] };
          }
          const lastIdx = l.sections.length - 1;
          const newSections = [...l.sections];
          newSections[lastIdx] = { ...newSections[lastIdx], symbols: [...newSections[lastIdx].symbols, symbol] };
          return { ...l, sections: coalesceSections(newSections) };
        }),
      };
    });
  }, [checkAuth]);

  const moveToList = useCallback((symbol, targetId) => {
    if (!checkAuth()) return;
    setState((st) => {
      const source = st.lists.find((l) => l.id === st.activeId);
      const target = st.lists.find((l) => l.id === targetId);
      if (!source || !target || source.id === target.id) return st;
      return {
        ...st,
        lists: st.lists.map((l) => {
          if (l.id === source.id) return { ...l, sections: coalesceSections(l.sections.map((s) => ({ ...s, symbols: s.symbols.filter((x) => x !== symbol) }))) };
          if (l.id !== target.id || l.sections.some((s) => s.symbols.includes(symbol))) return l;
          if (!l.sections || l.sections.length === 0) {
            return { ...l, sections: [{ title: "", symbols: [symbol] }] };
          }
          const lastIdx = l.sections.length - 1;
          const newSections = [...l.sections];
          newSections[lastIdx] = { ...newSections[lastIdx], symbols: [...newSections[lastIdx].symbols, symbol] };
          return { ...l, sections: coalesceSections(newSections) };
        }),
      };
    });
  }, [checkAuth]);

  const setActive = useCallback((id) => setState((st) => ({ ...st, activeId: id })), []);

  const createList = useCallback((name, color) => {
    if (!checkAuth()) return null;
    const list = { id: uid(), name: name.trim() || "Nouvelle liste", color: color || LIST_COLORS[4], sections: [] };
    setState((st) => ({ ...st, activeId: list.id, lists: [...st.lists, list] }));
    return list;
  }, [checkAuth]);

  const renameList = useCallback((id, name, color) => {
    if (!checkAuth()) return;
    updateList(id, (l) => ({ ...l, name: name.trim() || l.name, color: color || l.color }));
  }, [updateList, checkAuth]);

  const deleteList = useCallback((id) => {
    if (!checkAuth()) return;
    setState((st) => {
      if (st.lists.length <= 1) return st;
      const lists = st.lists.filter((l) => l.id !== id);
      return { activeId: st.activeId === id ? lists[0].id : st.activeId, lists };
    });
  }, [checkAuth]);

  return {
    lists: state.lists,
    active,
    sections: active.sections,
    allSymbols,
    add,
    remove,
    addSection,
    deleteSection,
    renameSection,
    has: (s) => allSymbols.includes(s),
    setActive,
    moveSymbol,
    addToList,
    moveToList,
    createList,
    renameList,
    deleteList,
    syncing,
    showExtHours,
    toggleExtHours,
  };
};
