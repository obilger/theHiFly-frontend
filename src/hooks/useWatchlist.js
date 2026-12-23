import { BACKEND_URL } from "@/lib/backendUrl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import axios from "axios";

const USER_API = `${BACKEND_URL}/api/user/watchlists`;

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

const applyListPalette = (state) => ({
  ...state,
  lists: state.lists.map((list, index) => ({
    ...list,
    color: LIST_COLORS.includes(list.color) ? list.color : LIST_COLORS[index % LIST_COLORS.length],
  })),
});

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
    { id: "main", name: "Main List", color: LIST_COLORS[0], sections: mainSections },
    { id: uid(), name: "Crypto", color: LIST_COLORS[1], sections: [{ title: "Crypto", symbols: ["BTC-USD", "ETH-USD", "SOL-USD", "ADA-USD", "DOGE-USD", "AVAX-USD"] }] },
    { id: uid(), name: "US Stocks", color: LIST_COLORS[2], sections: [{ title: "Stocks", symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "TSLA", "IBKR", "JPM", "NFLX"] }] },
  ],
});

export const createGuestDefaultState = () => ({
  activeId: "us",
  lists: [
    {
      id: "us",
      name: "US Markets",
      color: LIST_COLORS[0],
      sections: [{
        title: "US Equities & Indices",
        symbols: ["AAPL", "MSFT", "NVDA", "AMZN", "GOOGL", "META", "BRK-B", "JPM", "AVGO", "TSLA", "SPY", "QQQ", "^DJI", "^GSPC", "^IXIC"],
      }],
    },
    {
      id: "asia",
      name: "Asia Markets",
      color: LIST_COLORS[1],
      sections: [{
        title: "Asian Equities & Indices",
        symbols: ["7203.T", "6758.T", "9984.T", "^N225", "005930.KS", "000660.KS", "0700.HK", "9988.HK", "0005.HK", "^HSI", "000001.SS", "000300.SS"],
      }],
    },
    {
      id: "europe",
      name: "Europe Markets",
      color: LIST_COLORS[2],
      sections: [{
        title: "European Equities & Indices",
        symbols: ["ASML.AS", "SAP.DE", "MC.PA", "OR.PA", "AIR.PA", "SAN.PA", "NOVO-B.CO", "NESN.SW", "SIE.DE", "^STOXX50E", "^FCHI", "^GDAXI", "^FTSE"],
      }],
    },
  ],
});

const userCacheKey = (userId) => `tv-clone-watchlists-user-v1:${userId}`;

const isValidState = (value) =>
  Array.isArray(value?.lists) && value.lists.length > 0 &&
  value.lists.every((list) => list && Array.isArray(list.sections) &&
    list.sections.every((section) => Array.isArray(section?.symbols)));

const loadUserCache = (userId) => {
  try {
    const raw = localStorage.getItem(userCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidState(parsed) ? applyListPalette(parsed) : null;
  } catch (_) {
    return null;
  }
};

const saveUserCache = (userId, value) => {
  try {
    localStorage.setItem(userCacheKey(userId), JSON.stringify(value));
  } catch (_) {}
};

export const useWatchlist = (user, onRequireAuth) => {
  const userId = user?.user_id || null;
  const authResolved = user !== undefined;
  const owner = useMemo(() => ({
    initial: userId ? loadUserCache(userId) || defaultState(DEFAULT_WATCHLIST) : createGuestDefaultState(),
    initialSyncing: !authResolved || Boolean(userId),
  }), [authResolved, userId]);
  const [snapshot, renderState] = useState(null);
  const [syncSnapshot, renderSyncing] = useState(null);
  const state = snapshot?.owner === owner ? snapshot.state : owner.initial;
  const syncing = syncSnapshot?.owner === owner ? syncSnapshot.value : owner.initialSyncing;
  const currentState = useRef(owner.initial);
  const account = useRef(null);
  const activeOwner = useRef(null);

  useLayoutEffect(() => {
    activeOwner.current = owner;
    currentState.current = owner.initial;
    renderState(null);
    renderSyncing(null);
    return () => { activeOwner.current = null; };
  }, [owner]);

  const applyState = useCallback((next) => {
    if (activeOwner.current !== owner) return;
    currentState.current = next;
    renderState({ owner, state: next });
  }, [owner]);

  const setSyncing = useCallback((value) => {
    if (activeOwner.current === owner) renderSyncing({ owner, value });
  }, [owner]);

  // Only edits enqueue saves. Loading a snapshot must never write it back.
  const setState = useCallback((edit) => {
    if (activeOwner.current !== owner || !authResolved) return;
    if (userId && account.current?.owner !== owner) return;
    const current = currentState.current;
    const next = edit(current);
    if (next === current) return;
    if (account.current) account.current.revision += 1;
    applyState(next);
  }, [applyState, authResolved, owner, userId]);

  useEffect(() => {
    if (!authResolved) {
      setSyncing(true);
      return undefined;
    }
    if (!userId) {
      applyState(createGuestDefaultState());
      setSyncing(false);
      return undefined;
    }

    const initial = owner.initial;
    const controller = new AbortController();
    const scope = {
      owner,
      userId,
      revision: 0,
      savedRevision: 0,
      writes: Promise.resolve(),
      signal: controller.signal,
      ready: false,
      refresh: null,
    };
    account.current = scope;
    applyState(initial);
    setSyncing(true);

    (async () => {
      try {
        const { data } = await axios.get(USER_API, { signal: controller.signal });
        if (activeOwner.current !== owner || account.current !== scope || scope.revision !== 0) return;
        if (isValidState(data?.state)) {
          const snapshot = applyListPalette(data.state);
          applyState(snapshot);
          saveUserCache(userId, snapshot);
        } else {
          await axios.put(USER_API, { state: initial }, { signal: controller.signal });
          if (activeOwner.current === owner && account.current === scope && scope.revision === 0) saveUserCache(userId, initial);
        }
      } catch (_) {
        // Leave the cached list in place when the connection is unavailable.
      } finally {
        if (activeOwner.current === owner && account.current === scope) {
          scope.ready = true;
          setSyncing(false);
        }
      }
    })();

    return () => {
      account.current = null;
      controller.abort();
      scope.refresh?.abort();
    };
  }, [applyState, authResolved, owner, setSyncing, userId]);

  useEffect(() => {
    const scope = account.current;
    if (activeOwner.current !== owner || scope?.owner !== owner || scope?.userId !== userId || syncing || !scope?.ready || scope.revision === scope.savedRevision) return undefined;
    const revision = scope.revision;
    saveUserCache(userId, state);
    const t = setTimeout(() => {
      scope.writes = scope.writes.then(async () => {
        if (activeOwner.current !== owner || account.current !== scope || scope.revision !== revision) return;
        try {
          await axios.put(USER_API, { state }, { signal: scope.signal, timeout: 10000 });
          scope.savedRevision = revision;
        } catch (_) {
          // A manual read must not discard edits whose save did not succeed.
        }
      });
    }, 800);
    return () => clearTimeout(t);
  }, [owner, state, syncing, userId]);

  const refresh = useCallback(async () => {
    const scope = account.current;
    if (scope?.userId !== userId || !scope?.ready || scope.refresh) return null;
    if (scope.revision !== scope.savedRevision) return false;

    const revision = scope.revision;
    const controller = new AbortController();
    scope.refresh = controller;
    try {
      const { data } = await axios.get(USER_API, { signal: controller.signal, timeout: 10000 });
      if (activeOwner.current !== owner || account.current !== scope || scope.revision !== revision) return null;
      if (!isValidState(data?.state)) return false;

      const snapshot = applyListPalette(data.state);
      const selectedId = currentState.current.activeId;
      snapshot.activeId = [selectedId, snapshot.activeId].find((id) =>
        snapshot.lists.some((list) => list.id === id)
      ) ?? snapshot.lists[0].id;
      applyState(snapshot);
      saveUserCache(userId, snapshot);
      return true;
    } catch (_) {
      return activeOwner.current === owner && account.current === scope && scope.revision === revision ? false : null;
    } finally {
      scope.refresh = null;
    }
  }, [applyState, owner, userId]);

  const active = state.lists.find((l) => l.id === state.activeId) || state.lists[0];
  const allSymbols = useMemo(() => active.sections.flatMap((s) => s.symbols), [active]);

  const updateList = useCallback((id, fn) => {
    setState((st) => ({ ...st, lists: st.lists.map((l) => (l.id === id ? fn(l) : l)) }));
  }, [setState]);

  const checkAuth = useCallback(() => {
    if (activeOwner.current !== owner) return false;
    if (!userId) {
      if (onRequireAuth) onRequireAuth("Please log in to your profile to modify watchlists.");
      return false;
    }
    return true;
  }, [owner, userId, onRequireAuth]);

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
  }, [checkAuth, setState]);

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
  }, [checkAuth, setState]);

  const setActive = useCallback((id) => setState((st) => (st.activeId === id ? st : { ...st, activeId: id })), [setState]);

  const createList = useCallback((name, color) => {
    if (!checkAuth()) return null;
    const list = { id: uid(), name: name.trim() || "Nouvelle liste", color: color || LIST_COLORS[4], sections: [] };
    setState((st) => ({ ...st, activeId: list.id, lists: [...st.lists, list] }));
    return list;
  }, [checkAuth, setState]);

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
  }, [checkAuth, setState]);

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
    refresh,
  };
};
