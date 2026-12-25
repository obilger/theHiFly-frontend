import { isNativeMobileApp } from "@/lib/nativeBridge";
import "./nativeMobileDesign.css";
import { BACKEND_URL } from "@/lib/backendUrl";
import { useEffect, useLayoutEffect, useMemo, useState, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { toast } from "sonner";
import { MainChart, formatVelaSymbol } from "@/components/chart/MainChart";
import { createPresetState, createGuestWorkspace, createGuestWorkspaces } from "@/lib/workspacePresets";
import { setPineLibraryOwner } from "@/components/chart/pineLibraryOwner";
import { PineEditorPanel } from "@/components/chart/PineEditorPanel";
import { WebWorkspaceMenu } from "@/components/chart/WebWorkspaceMenu";
import { WebWorkspaceNameDialog } from "@/components/chart/WebWorkspaceNameDialog";
import { WorkspaceMenuPopover } from "@/components/chart/WorkspaceMenuPopover";
import { NewWorkspaceDialog } from "@/components/chart/NewWorkspaceDialog";
import { DeleteWorkspaceDialog } from "@/components/chart/DeleteWorkspaceDialog";
import { SaveAsWorkspaceDialog } from "@/components/chart/SaveAsWorkspaceDialog";
import { IndicatorSettingsDialog } from "@/components/layout/IndicatorSettingsDialog";
import { Watchlist } from "@/components/watchlist/Watchlist";
import { SymbolDetails } from "@/components/watchlist/SymbolDetails";
import { SymbolNews } from "@/components/watchlist/SymbolNews";
import { SymbolSearch } from "@/components/SymbolSearch";
import { AlertDialog } from "@/components/alerts/AlertDialog";
import { ListNameDialog } from "@/components/watchlist/ListNameDialog";
import { AlertsPanel } from "@/components/alerts/AlertsPanel";
import { NewsPanel } from "@/components/news/NewsPanel";
import { CalendarPanel } from "@/components/calendar/CalendarPanel";
import { MobileNewsSheet } from "@/components/layout/MobileNewsSheet";
import { RightRail } from "@/components/layout/RightRail";
import { useAlerts } from "@/hooks/useAlerts";
import { useQuotes } from "@/hooks/useQuotes";
import { useWatchlist } from "@/hooks/useWatchlist";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import { resolveChartAccess } from "@/lib/chartAccess";
import { canUsePineScript } from "@/lib/pineAccess";
import { checkoutMessage, clearPendingCheckout, verifiedSubscription } from "@/hooks/subscriptionVerification";
import { useSubscription } from "@/hooks/useSubscription";
import PaywallModal from "@/components/subscription/PaywallModal";
import { MobileTopBar } from "@/components/layout/MobileTopBar";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileAlertsContent } from "@/components/layout/MobileAlertsSheet";
import { MobileAccountContent } from "@/components/layout/MobileAccountSheet";
import { DEFAULT_PARAMS, mergeParams } from "@/lib/indicatorParams";
import { displaySymbol } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";
import { TEMPLATES } from "@/components/chart/PineEditorPanel";
import { useWorkspaceOwner } from "@/hooks/useWorkspaceOwner";
import { Menu } from "lucide-react";
import { appendPineWorkspaceScript, samePineSource } from "@/components/chart/pineWorkspaceScripts";

export const DEFAULT_INDICATORS = {
  ribbon: true,
  volume: true,
  volumeProfile: true,
  rsi: false,
  macd: true,
  stochasticRsi: true,
};

export const DEFAULT_PINESCRIPTS = [
  {
    id: "pine-default-ema-ribbon",
    title: "EMA Ribbon",
    code: TEMPLATES.emaRibbon,
    overlay: true,
  },
];

export const DEFAULT_VELA_STATE = {
  version: 1,
  layout: "single",
  charts: [
    {
      id: "c0",
      symbol: "yahoo:BTC-USD",
      timeframe: "60",
      rendererConfig: {
        layout: {
          textColor: "#787b86",
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { visible: false },
        },
        priceScale: {
          borderColor: "#252a34",
        },
      },
      indicators: {
        manifest: [],
        natives: ["volume", "vpvr", "macd", "stochastic-rsi"],
      },
    },
  ],
};

const WORKSPACE_DEFAULTS = {
  symbol: "BTC-USD",
  interval: "1h",
  indicators: DEFAULT_INDICATORS,
  storedParams: DEFAULT_PARAMS,
  activePineScript: TEMPLATES.emaRibbon,
  pineScripts: DEFAULT_PINESCRIPTS,
  pineRunRequest: null,
  workspaceMenuAnchor: null,
  workspaceMenuOpen: false,
  newWorkspaceDialogOpen: false,
  saveAsDialogOpen: false,
  deleteWorkspaceTarget: null,
  settingsId: null,
  velaState: DEFAULT_VELA_STATE,
  workspaceLoadedUserId: null,
  activeWorkspaceId: "default",
  workspaces: [{
    id: "default", name: "Default", interval: "1h", indicators: DEFAULT_INDICATORS,
    indicator_params: DEFAULT_PARAMS, active_pinescript: TEMPLATES.emaRibbon,
    pinescripts: DEFAULT_PINESCRIPTS, vela_state: DEFAULT_VELA_STATE,
  }],
};

function createGuestWorkspaceDefaults() {
  const workspaces = createGuestWorkspaces();
  return {
    ...WORKSPACE_DEFAULTS,
    indicators: workspaces[0].indicators,
    activePineScript: "",
    pineScripts: [],
    velaState: workspaces[0].vela_state,
    activeWorkspaceId: workspaces[0].id,
    workspaces,
  };
}

export default function ChartPage() {
  const { user: accountUser, config } = useAuth();
  const subscription = useSubscription();
  const { user, key } = resolveChartAccess(accountUser, subscription.confirmedAccess);
  return <ScopedChartPage key={key} user={user} accountUser={accountUser} config={config} subscription={subscription} />;
}

function ScopedChartPage({ user, accountUser, config, subscription }) {
  const { t } = useTranslation();
  const { isMobile, isMobileLandscape, isMobilePortrait } = useMobileLayout();
  const nativeMobile = isNativeMobileApp();
  const webWorkspaces = !nativeMobile;
  const desktopWeb = !isMobile && webWorkspaces;
  const [mobileTab, setMobileTab] = useState("watchlist");
  const [mobileChartNavExpanded, setMobileChartNavExpanded] = useState(false);
  const mobileBottomNavRef = useRef(null);
  const mobileNavPointerStartRef = useRef(null);
  const mobileTabBeforeProfileRef = useRef("watchlist");
  const [mobileNewsTab, setMobileNewsTab] = useState("symbol");
  const [selectedMobileNews, setSelectedMobileNews] = useState(null);

  const mobileChartRef = useRef(null);

  const [theme, setTheme] = usePersistedState("app-theme", "dark");
  const [fontSize, setFontSize] = usePersistedState("watchlist-font-size", "14");

  useEffect(() => {
    if (!["12", "14", "16"].includes(String(fontSize))) setFontSize("14");
  }, [fontSize, setFontSize]);
  // Account workspaces come only from the authenticated backend. Guests use public native templates in memory.
  // Do not persist these values in browser-wide localStorage: that would leak state
  // between accounts sharing the same browser.
  const guestDefaults = useMemo(createGuestWorkspaceDefaults, []);
  const { values, setters, isWorkspaceOwner } = useWorkspaceOwner(user?.user_id, user ? WORKSPACE_DEFAULTS : guestDefaults);
  const { symbol, interval, indicators, storedParams, activePineScript, pineScripts, pineRunRequest, settingsId, velaState, workspaceLoadedUserId, activeWorkspaceId, workspaceMenuAnchor, workspaceMenuOpen, newWorkspaceDialogOpen, saveAsDialogOpen, deleteWorkspaceTarget, workspaces: ownerWorkspaces } = values;
  const workspaces = useMemo(() => user ? ownerWorkspaces : ownerWorkspaces.map((ws) => ({ ...ws, name: t(`workspacePresets.${ws.presetId}`) })), [user, ownerWorkspaces, t]);
  const { symbol: setSymbol, interval: setInterval, indicators: setIndicators, storedParams: setStoredParams, activePineScript: setActivePineScript, pineScripts: setPineScripts, pineRunRequest: setPineRunRequest, settingsId: setSettingsId, velaState: setVelaState, workspaceLoadedUserId: setWorkspaceLoadedUserId, activeWorkspaceId: setActiveWorkspaceId, workspaceMenuAnchor: setWorkspaceMenuAnchor, workspaceMenuOpen: setWorkspaceMenuOpen, newWorkspaceDialogOpen: setNewWorkspaceDialogOpen, saveAsDialogOpen: setSaveAsDialogOpen, deleteWorkspaceTarget: setDeleteWorkspaceTarget, workspaces: setWorkspaces } = setters;
  const params = useMemo(() => mergeParams(storedParams), [storedParams]);
  const pineRunRequestCounterRef = useRef(0);
  const [pineEditorOpen, setPineEditorOpen] = usePersistedState("pine-editor-open", false);
  const closeWorkspaceMenu = useCallback(() => setWorkspaceMenuOpen(false), [setWorkspaceMenuOpen]);
  const restoreWorkspaceFocus = useCallback(() => {
    const focusTrigger = (remaining) => {
      const current = workspaceMenuAnchor?.isConnected ? workspaceMenuAnchor
        : [...document.querySelectorAll("[data-testid='mobile-workspace-menu-trigger'], button[data-widget-id='vela-workspace-menu-trigger'], .vela-workspace-menu-btn")]
          .find((element) => element.getClientRects().length > 0);
      if (current) current.focus({ preventScroll: true });
      // The chart can recreate its toolbar when the selected workspace changes.
      else if (remaining > 0 && document.activeElement === document.body) {
        requestAnimationFrame(() => focusTrigger(remaining - 1));
      }
    };
    requestAnimationFrame(() => focusTrigger(8));
  }, [workspaceMenuAnchor]);

  const [alertOpen, setAlertOpen] = useState(false);
  const [alertInitialPrice, setAlertInitialPrice] = useState(null);
  const [alertTargetPane, setAlertTargetPane] = useState(null);
  const [editAlertItem, setEditAlertItem] = useState(null);
  const [flashedAlert, setFlashedAlert] = useState(null);
  const cursorPriceRef = useRef(null);
  const flashTimerRef = useRef(null);

  const handleSelectAlert = (al) => {
    if (!al) return;
    setSymbol(al.symbol);
    setFlashedAlert(al);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      setFlashedAlert(null);
    }, 2500);
  };
  const [listDialog, setListDialog] = useState(null);
  const [rail, setRail] = useState("watchlist");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchFromChart, setSearchFromChart] = useState(false);

  const [bottomHeight, setBottomHeight] = usePersistedState("right-sidebar-bottom-height", 280);
  const [newsDetailsExpanded, setNewsDetailsExpanded] = useState(false);
  const [sidebarWidth, setSidebarWidth] = usePersistedState("right-sidebar-width", 340);
  const isDraggingVerticalRef = useRef(false);
  const isDraggingHorizontalRef = useRef(false);

  const handleResizeBottomMouseDown = useCallback((e) => {
    e.preventDefault();
    isDraggingVerticalRef.current = true;
    const startY = e.clientY;
    const startHeight = bottomHeight;

    document.body.style.cursor = "ns-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent) => {
      if (!isDraggingVerticalRef.current) return;
      const deltaY = moveEvent.clientY - startY;
      const newHeight = Math.max(100, Math.min(600, startHeight - deltaY));
      setBottomHeight(newHeight);
    };

    const handleMouseUp = () => {
      isDraggingVerticalRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }, [bottomHeight, setBottomHeight]);

  const handleResizeSidebarMouseDown = useCallback((e) => {
    e.preventDefault();
    isDraggingHorizontalRef.current = true;
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    document.body.style.cursor = "ew-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent) => {
      if (!isDraggingHorizontalRef.current) return;
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(240, Math.min(600, startWidth - deltaX));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      isDraggingHorizontalRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  }, [sidebarWidth, setSidebarWidth]);

  const handleResizeKey = (event, value, setValue, min, decreaseKey, increaseKey) => {
    const next = {
      [decreaseKey]: value - 16,
      [increaseKey]: value + 16,
      Home: min,
      End: 600,
    }[event.key];
    if (typeof next !== "number") return;
    event.preventDefault();
    setValue(Math.max(min, Math.min(600, next)));
  };

  const inDesktopNews = desktopWeb && rail === "news";
  const bottomVisible = !inDesktopNews || newsDetailsExpanded;

  // The wide native WebView must obey the same permission as a phone.
  const canUseMobilePine = canUsePineScript({ nativeMobile, isMobile, config, user });

  // Publish before Vela's passive attachment effect initializes the picker.
  useLayoutEffect(() => {
    if (typeof window === "undefined") return undefined;
    window.__canUseMobilePine = canUseMobilePine;
    return () => { window.__canUseMobilePine = false; };
  }, [canUseMobilePine]);
  const pineLibraryUserId = user?.user_id;
  useLayoutEffect(() => {
    setPineLibraryOwner(pineLibraryUserId);
    return () => setPineLibraryOwner(null);
  }, [pineLibraryUserId]);
  // A workspace is ready only when the response belongs to the currently authenticated user.
  const workspaceLoaded = Boolean(user?.user_id && workspaceLoadedUserId === user.user_id);
  const { subStatus, offerings, showPaywall, fetchStatus, syncRevenueCat } = subscription;
  const [paywallManualOpen, setPaywallManualOpen] = useState(false);
  const [dismissedAutoPaywall, setDismissedAutoPaywall] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState("");

  const requireAuth = useCallback((message) => {
    if (accountUser && !user) {
      setPaywallManualOpen(true);
      return;
    }
    setAuthMessage(message || t("prompts.pleaseSignIn"));
    setAuthOpen(true);
  }, [accountUser, user, t]);
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const v = searchParams.get("verified");
    if (v) {
      if (v === "1") {
        toast.success(t("auth.emailConfirmedCanLogin"));
        setAuthOpen(true);
      } else toast.error(v === "expired" ? t("chart.linkExpired") : t("chart.linkInvalid"));
      setSearchParams({}, { replace: true });
    }

    const accountId = accountUser?.user_id;
    if (accountId && clearPendingCheckout(accountId)) {
      syncRevenueCat().then((res) => {
        if (verifiedSubscription(res)) {
          toast.success(t("subscription.alreadyActive"));
        } else if (res) {
          toast.info(t("subscription." + checkoutMessage(res)));
        }
      });
    }
  }, [searchParams, setSearchParams, syncRevenueCat, t, accountUser?.user_id]);

  // Toast trigger on subscription activation transition
  const prevSubStatusRef = useRef(subStatus?.status);
  useEffect(() => {
    if (prevSubStatusRef.current && prevSubStatusRef.current !== "active" && subStatus?.status === "active") {
      toast.success(t("subscription.subscriptionActivated"));
    }
    prevSubStatusRef.current = subStatus?.status;
  }, [subStatus?.status, t]);

  const watchlist = useWatchlist(user, requireAuth);
  const refreshWatchlist = watchlist.refresh;
  const refreshMobileWatchlist = useCallback(async () => {
    if (await refreshWatchlist() === false) toast.error(t("watchlist.refreshFailed"));
  }, [refreshWatchlist, t]);

  // Hydrate only the current workspace session. Previous rows, drawings and draft
  // are already hidden by the owner-scoped snapshot even before this effect runs.
  useEffect(() => {
    const userId = user?.user_id;
    if (!userId) return;
    const controller = new AbortController();
    // Remove legacy browser-wide workspace keys. They are intentionally no longer read.
    try {
      [
        "tv-clone-symbol",
        "tv-clone-interval",
        "tv-clone-workspace-indicators",
        "tv-clone-indicator-params",
        "tv-clone-active-pinescript",
        "tv-clone-workspace-pinescripts",
      ].forEach((key) => localStorage.removeItem(key));
    } catch (_) {}

    axios
      .get(`${BACKEND_URL}/api/user/workspaces`, { signal: controller.signal })
      .then((res) => {
        // Ignore a response belonging to an account that has since logged out or changed.
        if (controller.signal.aborted || !isWorkspaceOwner()) return;
        const list = res.data?.workspaces;
        const activeId = res.data?.active_workspace_id;
        if (Array.isArray(list) && list.length > 0) {
          setWorkspaces(list);
          const activeWs = list.find((w) => w.id === activeId) || list[0];
          setActiveWorkspaceId(activeWs.id);

          if (activeWs.symbol) setSymbol(activeWs.symbol);
          if (activeWs.interval) setInterval(activeWs.interval);
          if (activeWs.indicators) setIndicators(activeWs.indicators);
          if (activeWs.indicator_params) setStoredParams(activeWs.indicator_params);
          if (activeWs.active_pinescript !== undefined) {
            setActivePineScript(typeof activeWs.active_pinescript === "string" ? activeWs.active_pinescript : "");
          }
          setPineScripts(Array.isArray(activeWs.pinescripts) ? activeWs.pinescripts : []);
          setVelaState(activeWs.vela_state || null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted && isWorkspaceOwner()) setWorkspaceLoadedUserId(userId);
      });
    return () => controller.abort();
  }, [user?.user_id, isWorkspaceOwner, setters]);
  const [alertSymbols, setAlertSymbols] = useState([]);
  const quoteSymbols = useMemo(
    () => Array.from(new Set([symbol, ...watchlist.allSymbols, ...alertSymbols])),
    [watchlist.allSymbols, symbol, alertSymbols],
  );
  const { quotes } = useQuotes(quoteSymbols);
  // Keep the live quote available to the alert callback without changing its identity
  // on every quote tick (MainChart owns hover-driven Vela menus).
  const currentChartQuotePriceRef = useRef(null);
  currentChartQuotePriceRef.current = quotes[symbol]?.price;
  const handleMainChartOpenAlert = useCallback((pointerPrice, paneKind) => {
    const priceToUse = pointerPrice ?? cursorPriceRef.current ?? currentChartQuotePriceRef.current;
    setAlertInitialPrice(priceToUse);
    setAlertTargetPane(paneKind ?? null);
    setEditAlertItem(null);
    setAlertOpen(true);
  }, []);
  const handleMainChartCrosshairPriceChange = useCallback((price) => {
    cursorPriceRef.current = price;
  }, []);
  const chartKnownSymbols = useMemo(() => [symbol], [symbol]);
  const { alerts, create: createAlert, update: updateAlert, remove: removeAlert, reset: resetAlert, triggeredCount } = useAlerts(quotes, user?.user_id, accountUser === null || Boolean(user));

  const handleCreateAlert = async (payload) => {
    const res = await createAlert(payload);
    setRail("alerts");
    return res;
  };

  const handleUpdateAlert = async (id, patch) => {
    const res = await updateAlert(id, patch);
    setRail("alerts");
    return res;
  };
  useEffect(() => {
    const activeAlerts = Array.isArray(alerts) ? alerts : [];
    const syms = Array.from(new Set(activeAlerts.filter((a) => a.status === "active").map((a) => a.symbol))).sort();
    setAlertSymbols((prev) => (prev.join(",") === syms.join(",") ? prev : syms));
  }, [alerts]);

  const [targetSection, setTargetSection] = useState(null);

  const addToWatchlist = (s) => {
    if (targetSection) {
      watchlist.add(s, targetSection.title, targetSection.index);
      setTargetSection((prev) =>
        prev
          ? {
              ...prev,
              index: prev.index != null ? prev.index + 1 : undefined,
            }
          : null
      );
    } else {
      watchlist.add(s);
    }
    toast.success(t("watchlist.addedToWatchlist", { symbol: displaySymbol(s) }));
  };
  const listActions = {
    lists: watchlist.lists,
    active: watchlist.active,
    onSelect: watchlist.setActive,
    onCreate: () => setListDialog("create"),
    onRename: () => setListDialog("rename"),
    onDelete: () => {
      const name = watchlist.active.name;
      watchlist.deleteList(watchlist.active.id);
      toast(t("watchlist.listDeleted", { name }));
    },
  };
  const onListSubmit = (name, color) => {
    if (listDialog === "create") {
      watchlist.createList(name, color);
      toast.success(t("watchlist.listCreated", { name: name.trim() }));
    } else watchlist.renameList(watchlist.active.id, name, color);
  };

  // Keep the app's workspace script ledger in sync with scripts added by Vela's Indicators picker.
  useEffect(() => {
    const handlePineScriptAdded = (event) => {
      const script = event.detail;
      if (!script?.code) return;
      setActivePineScript(script.code);
      setPineScripts((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        const existing = list.find((item) => item.code === script.code || item.title === script.title);
        if (existing) {
          return list.map((item) => item.id === existing.id
            ? { ...item, title: script.title, code: script.code, overlay: script.overlay }
            : item);
        }
        return [...list, {
          id: "pine-picker-" + Date.now(),
          title: script.title || "PineScript",
          code: script.code,
          overlay: script.overlay !== false,
        }];
      });
    };
    window.addEventListener("tradingcharts:pinescript-added", handlePineScriptAdded);
    return () => window.removeEventListener("tradingcharts:pinescript-added", handlePineScriptAdded);
  }, [setActivePineScript, setPineScripts]);

  const handlePineScriptRemoved = useCallback((removed) => {
    if (!removed?.code) return;
    setPineScripts((prev) => (Array.isArray(prev) ? prev.filter((item) => item.code !== removed.code) : []));
  }, [setPineScripts]);

  const handleToggleIndicator = (id) => {
    if (!user) {
      requireAuth(t("prompts.pleaseSignInIndicators"));
      return;
    }
    setIndicators((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const currentWorkspace = useMemo(() => {
    return workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0] || { name: "Default" };
  }, [workspaces, activeWorkspaceId]);

  const handleSaveWorkspace = useCallback(async (currentVelaState) => {
    if (!isWorkspaceOwner()) return false;
    if (!user) {
      toast.error(t("prompts.pleaseSignInSaveWorkspace"));
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return false;
    }
    try {
      const stateToSave = currentVelaState || velaState;
      const res = await axios.put(`${BACKEND_URL}/api/user/workspaces/${activeWorkspaceId}`, {
        name: currentWorkspace.name,
        interval,
        indicators,
        indicator_params: storedParams,
        active_pinescript: activePineScript,
        pinescripts: pineScripts,
        vela_state: stateToSave,
      });
      if (!isWorkspaceOwner()) return false;
      if (res.data?.workspace) {
        setWorkspaces((prev) =>
          prev.map((w) => (w.id === activeWorkspaceId ? res.data.workspace : w))
        );
        if (res.data.workspace.vela_state) {
          setVelaState(res.data.workspace.vela_state);
        } else if (stateToSave) {
          setVelaState(stateToSave);
        }
      } else if (stateToSave) {
        setVelaState(stateToSave);
      }
      toast.success(t("workspaces.workspaceSaved"));
      return true;
    } catch (_) {
      if (!isWorkspaceOwner()) return false;
      toast.error(t("chart.workspaceSaveError"));
      return false;
    }
  }, [isWorkspaceOwner, setVelaState, setWorkspaces, user, t, requireAuth, velaState, activeWorkspaceId, currentWorkspace, interval, indicators, storedParams, activePineScript, pineScripts]);

  const handleSelectWorkspace = async (ws) => {
    if (!isWorkspaceOwner()) return false;
    if (!ws || ws.id === activeWorkspaceId) return false;
    if (!user) {
      // Rebuild only from the allowlisted public preset; do not trust a supplied
      // workspace payload or invoke any authenticated workspace endpoint.
      const guest = createGuestWorkspace(ws.id, formatVelaSymbol(symbol));
      if (!guest) return false;
      setActiveWorkspaceId(guest.id);
      setInterval(guest.interval);
      setIndicators(guest.indicators);
      setStoredParams(DEFAULT_PARAMS);
      setActivePineScript("");
      setPineScripts([]);
      setVelaState(guest.vela_state);
      toast.success(t("workspaces.workspaceLoaded", { name: t(`workspacePresets.${guest.presetId}`) }));
      return true;
    }
    if (webWorkspaces && user) {
      try {
        await axios.put(`${BACKEND_URL}/api/user/workspaces/${ws.id}/activate`);
      } catch {
        return false;
      }
      if (!isWorkspaceOwner()) return false;
    }

    setActiveWorkspaceId(ws.id);
    if (ws.interval) setInterval(ws.interval);
    setIndicators(ws.indicators || DEFAULT_INDICATORS);
    setStoredParams(ws.indicator_params || DEFAULT_PARAMS);
    setActivePineScript(typeof ws.active_pinescript === "string" ? ws.active_pinescript : "");
    setPineScripts(Array.isArray(ws.pinescripts) ? ws.pinescripts : []);
    setVelaState(ws.vela_state || null);

    // Keep the historical optimistic behavior in the native WebView.
    if (!webWorkspaces && user) {
      try {
        await axios.put(`${BACKEND_URL}/api/user/workspaces/${ws.id}/activate`);
      } catch (e) {
        console.warn("Failed to activate workspace on server:", e);
      }
    }
    if (!isWorkspaceOwner()) return false;
    toast.success(t("workspaces.workspaceLoaded", { name: ws.name }));
    return true;
  };

  const handleOpenWorkspaceMenu = useCallback((triggerBtn) => {
    setWorkspaceMenuAnchor(triggerBtn || null);
    setWorkspaceMenuOpen((prev) => !prev);
  }, [setWorkspaceMenuAnchor, setWorkspaceMenuOpen]);

  const handleRequestNewWorkspace = () => {
    if (!user) {
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return;
    }
    setNewWorkspaceDialogOpen(true);
  };

  const handleRequestSaveAsWorkspace = () => {
    if (!user) {
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return;
    }
    setSaveAsDialogOpen(true);
  };

  const handleSaveAsWorkspace = async (name) => {
    if (!isWorkspaceOwner()) return false;
    if (!user) {
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return false;
    }
    try {
      const res = await axios.post(`${BACKEND_URL}/api/user/workspaces`, {
        name,
        interval,
        indicators,
        indicator_params: storedParams,
        active_pinescript: activePineScript,
        pinescripts: pineScripts,
        vela_state: velaState,
      });

      const newWs = res.data?.workspace;
      if (!isWorkspaceOwner() || !newWs?.id) return false;
      const newActiveId = res.data?.active_workspace_id || newWs.id;
      setWorkspaces((prev) => [...prev, newWs]);
      setActiveWorkspaceId(newActiveId);
      toast.success(t("workspaces.workspaceCreated", { name }));
      return true;
    } catch (_) {
      if (!isWorkspaceOwner()) return false;
      if (!webWorkspaces) toast.error(t("chart.workspaceSaveError"));
      return false;
    }
  };

  const handleCreateWorkspace = async (name, presetId) => {
    if (!isWorkspaceOwner()) return false;
    if (!user) {
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return false;
    }
    try {
      // Empty indicators / price-only layout
      const emptyIndicators = {
        ribbon: false,
        volume: false,
        volumeProfile: false,
        rsi: false,
        macd: false,
        stochasticRsi: false,
      };
      const presetState = presetId ? createPresetState(presetId, formatVelaSymbol(symbol)) : null;
      const res = await axios.post(`${BACKEND_URL}/api/user/workspaces`, {
        name,
        interval: "1h",
        indicators: emptyIndicators,
        indicator_params: DEFAULT_PARAMS,
        active_pinescript: "",
        pinescripts: [],
        vela_state: presetState,
      });

      const newWs = res.data?.workspace;
      if (!isWorkspaceOwner() || !newWs?.id) return false;
      const newActiveId = res.data?.active_workspace_id || newWs.id;
      setWorkspaces((prev) => [...prev, newWs]);
      setActiveWorkspaceId(newActiveId);
      setInterval("1h");
      setIndicators(emptyIndicators);
      setStoredParams(DEFAULT_PARAMS);
      setActivePineScript("");
      setPineScripts([]);
      setVelaState(newWs.vela_state || presetState);
      toast.success(t("workspaces.workspaceCreated", { name }));
      return true;
    } catch (_) {
      if (!isWorkspaceOwner()) return false;
      if (!webWorkspaces) toast.error(t("chart.workspaceCreateError"));
      return false;
    }
  };

  const handleRenameWorkspace = async (workspaceId, newName) => {
    if (!isWorkspaceOwner()) return false;
    if (!user) {
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return;
    }
    try {
      const res = await axios.put(`${BACKEND_URL}/api/user/workspaces/${workspaceId}`, {
        name: newName,
      });
      if (!isWorkspaceOwner()) return false;
      const updated = res.data?.workspace;
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === workspaceId ? { ...w, name: updated?.name || newName } : w))
      );
      toast.success(t("workspaces.workspaceRenamed", { name: newName }));
    } catch (_) {
      if (!isWorkspaceOwner()) return false;
      toast.error(t("chart.workspaceRenameError"));
    }
  };

  const handleRequestDeleteWorkspace = (ws) => {
    if (!user) {
      requireAuth(t("prompts.pleaseSignInSaveWorkspace"));
      return;
    }
    if (workspaces.length <= 1) {
      toast.error(t("workspaces.cannotDeleteLast"));
      return;
    }
    setDeleteWorkspaceTarget(ws);
  };

  const handleConfirmDeleteWorkspace = async (workspaceId) => {
    if (!isWorkspaceOwner()) return false;
    if (!user) return;
    try {
      const wsToDelete = workspaces.find((w) => w.id === workspaceId);
      const res = await axios.delete(`${BACKEND_URL}/api/user/workspaces/${workspaceId}`);
      if (!isWorkspaceOwner()) return false;
      if (res.data?.ok) {
        const remaining = workspaces.filter((w) => w.id !== workspaceId);
        setWorkspaces(remaining);
        if (res.data.fallback) {
          const fallbackWs = res.data.workspace || remaining[0];
          setActiveWorkspaceId(fallbackWs.id);
          if (fallbackWs.interval) setInterval(fallbackWs.interval);
          setIndicators(fallbackWs.indicators || DEFAULT_INDICATORS);
          setStoredParams(fallbackWs.indicator_params || DEFAULT_PARAMS);
          setActivePineScript(typeof fallbackWs.active_pinescript === "string" ? fallbackWs.active_pinescript : "");
          setPineScripts(Array.isArray(fallbackWs.pinescripts) ? fallbackWs.pinescripts : []);
          setVelaState(fallbackWs.vela_state || null);
          toast.warning(t("workspaces.deleteActiveWarning"));
        }
        toast.success(t("workspaces.workspaceDeleted", { name: wsToDelete?.name || "Workspace" }));
      }
    } catch (_) {
      if (!isWorkspaceOwner()) return false;
      toast.error(t("chart.workspaceDeleteError"));
    }
  };

  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    }
  }, [theme]);

  // Auto-collapse the expanded navigation after 3 seconds without interaction.
  useEffect(() => {
    if (!isMobilePortrait || mobileTab !== "chart" || !mobileChartNavExpanded) return undefined;
    let timeoutId;
    const scheduleCollapse = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setMobileChartNavExpanded(false), 3000);
    };
    scheduleCollapse();
    const handleInteraction = (event) => {
      if (mobileBottomNavRef.current?.contains(event.target)) scheduleCollapse();
    };
    document.addEventListener("pointerdown", handleInteraction, true);
    document.addEventListener("keydown", handleInteraction, true);
    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("pointerdown", handleInteraction, true);
      document.removeEventListener("keydown", handleInteraction, true);
    };
  }, [isMobilePortrait, mobileTab, mobileChartNavExpanded]);

  // Collapse the expanded chart navigation after a brief tap outside it.
  // Ignore drags and longer chart gestures so normal Vela interactions keep working.
  useEffect(() => {
    if (!isMobilePortrait || mobileTab !== "chart" || !mobileChartNavExpanded) {
      mobileNavPointerStartRef.current = null;
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (mobileBottomNavRef.current?.contains(event.target)) {
        mobileNavPointerStartRef.current = null;
        return;
      }
      mobileNavPointerStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        time: Date.now(),
      };
    };

    const handlePointerUp = (event) => {
      const start = mobileNavPointerStartRef.current;
      mobileNavPointerStartRef.current = null;
      if (!start || mobileBottomNavRef.current?.contains(event.target)) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      const elapsed = Date.now() - start.time;
      if (elapsed <= 300 && moved <= 12) setMobileChartNavExpanded(false);
    };
    const handlePointerCancel = () => {
      mobileNavPointerStartRef.current = null;
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("pointerup", handlePointerUp, true);
    document.addEventListener("pointercancel", handlePointerCancel, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("pointerup", handlePointerUp, true);
      document.removeEventListener("pointercancel", handlePointerCancel, true);
    };
  }, [isMobilePortrait, mobileTab, mobileChartNavExpanded]);

  // The chart workspace is mounted while hidden behind the mobile Watchlist tab.
  // Reapply its theme on the next frame after the Chart tab becomes visible.
  useEffect(() => {
    if (!isMobilePortrait || mobileTab !== "chart") return undefined;
    const frame = window.requestAnimationFrame(() => {
      mobileChartRef.current?.refreshTheme?.();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isMobilePortrait, mobileTab, theme]);


  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, [setTheme]);

  const WorkspacePopover = webWorkspaces || !user ? WebWorkspaceMenu : WorkspaceMenuPopover;

  return (
    <div className={`${isMobile ? "h-[100dvh]" : "h-screen"} w-screen flex flex-col bg-background text-foreground overflow-hidden ${theme}`} data-testid="chart-page" data-native-mobile={nativeMobile ? "true" : undefined}>
      {/* Mobile Portrait / Mobile Landscape Layout */}
      {isMobile ? (
        <div className="relative flex flex-col h-full w-full overflow-hidden">
          {/* Top Bar on Mobile Portrait */}
          {isMobilePortrait && (
            <div data-native-mobile-header className={`z-40 bg-card/55 backdrop-blur-xl pt-[env(safe-area-inset-top,0px)] ${mobileTab === "watchlist" ? "absolute inset-x-0 top-0" : "shrink-0"}`}>
            <MobileTopBar
              nativeAppearance={nativeMobile}
              symbol={symbol}
              user={accountUser}
              currentWorkspaceName={currentWorkspace?.name || "Default"}
              onOpenWorkspaceMenu={handleOpenWorkspaceMenu}
              activeTab={mobileTab}
              lists={listActions}
              onAddSymbol={() => setSearchOpen(true)}
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenProfile={() => {
                if (mobileTab === "profile") {
                  setMobileTab(mobileTabBeforeProfileRef.current);
                } else {
                  mobileTabBeforeProfileRef.current = mobileTab;
                  setMobileTab("profile");
                }
              }}
            />
            </div>
          )}

          {/* Main Content Area on Mobile */}
          <div className="flex-1 min-h-0 flex flex-col relative">
            {/* Primary Watchlist View (Mobile Portrait) */}
            {isMobilePortrait && mobileTab === "watchlist" && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent" data-testid="mobile-watchlist-page">
                <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                  <Watchlist
                    sections={watchlist.sections}
                    quotes={quotes}
                    active={symbol}
                    isMobile={true}
                    hideSwitcher={true}
                    onRefresh={isNativeMobileApp() && user?.user_id && !watchlist.syncing ? refreshMobileWatchlist : undefined}
                    onSelect={(s) => {
                      setSymbol(s);
                      setMobileTab("chart");
                    }}
                    onRemove={watchlist.remove}
                    onAdd={(sec, idx) => {
                      setTargetSection(sec !== undefined ? { title: sec, index: idx } : null);
                      setSearchOpen(true);
                    }}
                    onAddAlert={(sym, initialPrice) => {
                      setSymbol(sym);
                      setAlertInitialPrice(initialPrice ?? quotes[sym]?.price);
                      setAlertTargetPane(null);
                      setEditAlertItem(null);
                      setAlertOpen(true);
                    }}
                    lists={listActions}
                    onMoveSymbol={watchlist.moveSymbol}
                    onMoveToList={(sym, targetId) => {
                      watchlist.moveToList(sym, targetId);
                      const targetList = watchlist.lists.find((l) => l.id === targetId);
                      if (targetList) toast.success(t("watchlist.movedToList", { symbol: displaySymbol(sym), list: targetList.name }));
                    }}
                    onAddToList={(sym, targetId) => {
                      watchlist.addToList(sym, targetId);
                      const targetList = watchlist.lists.find((l) => l.id === targetId);
                      if (targetList) toast.success(t("watchlist.addedToWatchlist", { symbol: displaySymbol(sym) }));
                    }}
                    onAddSection={(title, targetSec, idx) => {
                      watchlist.addSection(title, targetSec, idx);
                      toast.success(t("watchlist.sectionAdded"));
                    }}
                    onDeleteSection={(secTitle) => {
                      watchlist.deleteSection(secTitle);
                      toast(t("watchlist.sectionDeleted", { title: secTitle }));
                    }}
                    onRenameSection={(oldTitle, newTitle) => {
                      watchlist.renameSection(oldTitle, newTitle);
                      toast.success(t("watchlist.sectionRenamed"));
                    }}
                    allLists={watchlist.lists}
                    fontSize={fontSize}
                  />
                </div>
              </div>
            )}

            {/* Primary News View with Sub-tabs (Mobile Portrait) */}
            {isMobilePortrait && mobileTab === "news" && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-background" data-testid="mobile-news-page" data-font-scale style={{ fontSize: `${fontSize}px`, "--font-scale": Number(fontSize) / 14 }}>
                {/* News Sub-Tabs Header */}
                <div className="h-10 shrink-0 border-b border-border bg-card/55 backdrop-blur-xl flex items-center px-2 gap-2">
                  <button
                    type="button"
                    data-testid="mobile-news-tab-symbol"
                    onClick={() => setMobileNewsTab("symbol")}
                    className={`flex-1 py-1 px-3 text-xs font-medium rounded transition-colors text-center truncate ${
                      mobileNewsTab === "symbol"
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-muted/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t("news.symbolNews")} · {displaySymbol(symbol)}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-news-tab-all"
                    onClick={() => setMobileNewsTab("all")}
                    className={`flex-1 py-1 px-3 text-xs font-medium rounded transition-colors text-center truncate ${
                      mobileNewsTab === "all"
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-muted/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t("news.allNews")}
                  </button>
                </div>

                {/* News Sub-Tab Content */}
                {mobileNewsTab === "symbol" ? (
                  <div className="flex-1 min-h-0 overflow-y-auto tv-scroll p-2 pb-[calc(132px+env(safe-area-inset-bottom,0px))]">
                    <SymbolDetails symbol={symbol} quote={quotes[symbol]} />
                    <SymbolNews symbol={symbol} onSelectNews={setSelectedMobileNews} fontSize={fontSize} />
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    <NewsPanel currentSymbol={symbol} onSelectNews={setSelectedMobileNews} fontSize={fontSize} mobileBottomNavClearance />
                  </div>
                )}
              </div>
            )}

            {/* Full-Page Calendar View (Mobile Portrait) */}
            {isMobilePortrait && mobileTab === "calendar" && (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-background" data-testid="mobile-calendar-page">
                <CalendarPanel fontSize={fontSize} mobileBottomNavClearance />
              </div>
            )}

            {/* Full-Page Alerts View (Mobile Portrait) */}
            {isMobilePortrait && mobileTab === "alerts" && (
              <MobileAlertsContent
                fontSize={fontSize}
                alerts={alerts}
                quotes={quotes}
                onSelectAlert={(al) => {
                  handleSelectAlert(al);
                  setMobileTab("chart");
                }}
                onRemoveAlert={removeAlert}
                onResetAlert={resetAlert}
                onAddAlert={() => {
                  setEditAlertItem(null);
                  setAlertOpen(true);
                }}
                onEditAlert={(item) => {
                  setEditAlertItem(item);
                  setAlertOpen(true);
                }}
              />
            )}

            {/* Full-Page Profile View (Mobile Portrait) */}
            {isMobilePortrait && mobileTab === "profile" && (
              <MobileAccountContent
                theme={theme}
                onToggleTheme={toggleTheme}
                fontSize={fontSize}
                onFontSizeChange={setFontSize}
                onOpenAuth={() => setAuthOpen(true)}
                subStatus={subStatus}
                onOpenPaywall={() => {
                  setPaywallManualOpen(true);
                }}
                onCheckStatus={fetchStatus}
              />
            )}

            {/* Main Full-Screen Chart Canvas (always visible on landscape, visible on portrait only when tab is chart) */}
            <main
              className={`flex-1 min-h-0 flex flex-col relative ${
                isMobilePortrait && mobileTab !== "chart" ? "hidden" : ""
              }`}
              data-testid="chart-area"
            >
              <MainChart
                ref={mobileChartRef}
                key={`${user?.user_id || "anonymous"}-${activeWorkspaceId}-${canUseMobilePine ? "pine" : "native-indicators"}`}
                symbol={symbol}
                knownSymbols={chartKnownSymbols}
                interval={interval}
                activePineScript={activePineScript}
                pineScripts={pineScripts}
                onPineScriptRemoved={handlePineScriptRemoved}
                onSaveWorkspace={handleSaveWorkspace}
                readOnlyWorkspace={!user}
                currentWorkspaceName={currentWorkspace?.name || "Default"}
                onOpenWorkspaceMenu={handleOpenWorkspaceMenu}
                onOpenSymbolSearch={() => {
                  setSearchFromChart(true);
                  setSearchOpen(true);
                }}
                isPineEditorOpen={false}
                onOpenAlert={handleMainChartOpenAlert}
                onCrosshairPriceChange={handleMainChartCrosshairPriceChange}
                alerts={alerts}
                flashedAlert={flashedAlert}
                onRemoveAlert={removeAlert}
                onUpdateAlert={updateAlert}
                velaState={velaState}
                workspaceLoaded={workspaceLoaded}
                theme={theme}
                user={user}
                indicators={indicators}
                storedParams={storedParams}
                canUsePineScript={canUseMobilePine}
                isMobile={isMobile}
                nativeTabletWorkspaceControls={!user && isMobileLandscape}
                workspaceMenuOpen={workspaceMenuOpen}
                preserveSelectedSymbolOnRestore={nativeMobile}
              />
            </main>
          </div>

          {/* Reserve the complete navigation + iOS safe-area height in the layout.
              The translucent surface stays full-width without covering Watchlist rows
              or Vela's own bottom toolbar. */}
          {isMobilePortrait && (
            <div
              data-testid="mobile-bottom-nav-slot"
              className="relative z-20 h-[calc(68px+env(safe-area-inset-bottom,0px))] w-full shrink-0 border-t border-border bg-card/55 backdrop-blur-xl"
            >
              <MobileBottomNav
                nativeAppearance={nativeMobile}
                activeTab={mobileTab}
                onSelectTab={(tab) => setMobileTab(tab)}
                alertsBadgeCount={triggeredCount}
              />
              <div className="h-[env(safe-area-inset-bottom,0px)]" aria-hidden="true" />
            </div>
          )}
        </div>
      ) : (
        /* Desktop Layout */
        <>
          <div className="flex flex-1 min-h-0">
            <main className="flex-1 min-w-0 flex flex-col" data-testid="chart-area">
              <div className="flex-1 min-h-0 flex flex-col" data-testid="panes-container">
                <MainChart
                  key={`${user?.user_id || "anonymous"}-${activeWorkspaceId}-${canUseMobilePine ? "pine" : "native-indicators"}`}
                  symbol={symbol}
                  knownSymbols={[symbol]}
                  interval={interval}
                  activePineScript={activePineScript}
                  pineScripts={pineScripts}
                  onPineScriptRemoved={handlePineScriptRemoved}
                  pineRunRequest={pineRunRequest}
                  desktopWeb={desktopWeb}
                  onSaveWorkspace={handleSaveWorkspace}
                readOnlyWorkspace={!user}
                  currentWorkspaceName={currentWorkspace?.name || "Default"}
                  onOpenWorkspaceMenu={handleOpenWorkspaceMenu}
                  isPineEditorOpen={pineEditorOpen}
                  onTogglePineEditor={() => setPineEditorOpen((prev) => !prev)}
                  onOpenAlert={(pointerPrice, paneKind) => {
                    const priceToUse = pointerPrice ?? cursorPriceRef.current ?? quotes[symbol]?.price;
                    setAlertInitialPrice(priceToUse);
                    setAlertTargetPane(paneKind ?? null);
                    setEditAlertItem(null);
                    setAlertOpen(true);
                  }}
                  onCrosshairPriceChange={(price) => {
                    cursorPriceRef.current = price;
                  }}
                  alerts={alerts}
                  flashedAlert={flashedAlert}
                  onRemoveAlert={removeAlert}
                  onUpdateAlert={updateAlert}
                  velaState={velaState}
              workspaceLoaded={workspaceLoaded}
                  theme={theme}
                  user={user}
                  indicators={indicators}
                  storedParams={storedParams}
                  canUsePineScript={canUseMobilePine}
                  isMobile={false}
                  nativeTabletWorkspaceControls={nativeMobile}
                  workspaceMenuOpen={workspaceMenuOpen}
                  preserveSelectedSymbolOnRestore={nativeMobile}
                />
              </div>
              {canUseMobilePine && (
                <PineEditorPanel
                  script={activePineScript}
                  desktopWeb={desktopWeb}
                  onScriptChange={(code) => {
                    // Editing or selecting a community script only changes the editor draft.
                    // Applied scripts are updated only when the user explicitly clicks Add.
                    setActivePineScript(code);
                  }}
                  onRunScript={(code) => {
                    if (!user) {
                      requireAuth(t("prompts.pleaseSignInPineScript"));
                      return;
                    }
                    if (desktopWeb && (!code.trim() || pineScripts.some((item) => samePineSource(item?.code, code)))) return false;
                    setActivePineScript(code);
                    const match = code.match(/indicator\s*\(\s*["\']([^"\']+)["\']/i);
                    const title = match ? match[1] : "PineScript";
                    const overlay = !/\boverlay\s*=\s*false\b/i.test(code);
                    const entry = { id: "pine-" + Date.now(), title, code, overlay };
                    setPineScripts((prev) => {
                      if (desktopWeb) return appendPineWorkspaceScript(prev, entry);
                      const list = Array.isArray(prev) ? prev : [];
                      const existing = list.find((item) => item.code === code || item.title === title);
                      if (existing) return list.map((item) => item.id === existing.id ? { ...item, title, code, overlay } : item);
                      return [...list, entry];
                    });
                    pineRunRequestCounterRef.current += 1;
                    setPineRunRequest({
                      id: pineRunRequestCounterRef.current,
                      code,
                      title,
                      overlay,
                    });
                    toast.success(t("pineEditor.scriptAddedToast"));
                  }}
                  isExpanded={pineEditorOpen}
                  onToggleExpand={() => setPineEditorOpen((prev) => !prev)}
                  user={user}
                  onRequireAuth={requireAuth}
                />
              )}
            </main>
            {rail && (
              <aside
                style={{ width: `${sidebarWidth}px` }}
                className="shrink-0 border-l border-border bg-card flex flex-col min-h-0 relative group/sidebar"
                id="chart-right-sidebar"
                data-testid="right-sidebar"
              >
                {/* Horizontal Sidebar Resizer Handle (Left Border) */}
                <div
                  data-testid="sidebar-horizontal-resizer"
                  onMouseDown={handleResizeSidebarMouseDown}
                  {...(desktopWeb && {
                    role: "separator", tabIndex: 0, "aria-orientation": "vertical",
                    "aria-label": t("frontendAudit.sidebarWidth"), "aria-controls": "chart-right-sidebar",
                    "aria-valuemin": 240, "aria-valuemax": 600, "aria-valuenow": sidebarWidth,
                    onKeyDown: (e) => handleResizeKey(e, sidebarWidth, setSidebarWidth, 240, "ArrowRight", "ArrowLeft"),
                  })}
                  className="absolute top-0 bottom-0 -left-1 w-2 cursor-ew-resize hover:bg-[#2962ff]/40 focus-visible:bg-[#2962ff]/60 focus-visible:outline focus-visible:outline-ring z-20 transition-colors"
                  title={t("chart.dragResizeSidebar")}
                />
                <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                  {rail === "watchlist" ? (
                    <Watchlist
                      sections={watchlist.sections}
                      quotes={quotes}
                      active={symbol}
                      isMobile={false}
                      desktopWeb={desktopWeb}
                      onSelect={setSymbol}
                      onRemove={watchlist.remove}
                      onAdd={(sec, idx) => {
                        setTargetSection(sec !== undefined ? { title: sec, index: idx } : null);
                        setSearchOpen(true);
                      }}
                      onAddAlert={(sym, initialPrice) => {
                        setSymbol(sym);
                        setAlertInitialPrice(initialPrice ?? quotes[sym]?.price);
                        setAlertTargetPane(null);
                        setEditAlertItem(null);
                        setAlertOpen(true);
                      }}
                      lists={listActions}
                      onMoveSymbol={watchlist.moveSymbol}
                      onMoveToList={(sym, targetId) => {
                        watchlist.moveToList(sym, targetId);
                        const targetList = watchlist.lists.find((l) => l.id === targetId);
                        if (targetList) toast.success(t("watchlist.movedToList", { symbol: displaySymbol(sym), list: targetList.name }));
                      }}
                      onAddToList={(sym, targetId) => {
                        watchlist.addToList(sym, targetId);
                        const targetList = watchlist.lists.find((l) => l.id === targetId);
                        if (targetList) toast.success(t("watchlist.addedToWatchlist", { symbol: displaySymbol(sym) }));
                      }}
                      onAddSection={(title, targetSec, idx) => {
                        watchlist.addSection(title, targetSec, idx);
                        toast.success(t("watchlist.sectionAdded"));
                      }}
                      onDeleteSection={(secTitle) => {
                        watchlist.deleteSection(secTitle);
                        toast(t("watchlist.sectionDeleted", { title: secTitle }));
                      }}
                      onRenameSection={(oldTitle, newTitle) => {
                        watchlist.renameSection(oldTitle, newTitle);
                        toast.success(t("watchlist.sectionRenamed"));
                      }}
                      allLists={watchlist.lists}
                      fontSize={fontSize}
                    />
                  ) : rail === "news" ? (
                    <NewsPanel currentSymbol={symbol} fontSize={fontSize} />
                  ) : rail === "calendar" ? (
                    <CalendarPanel fontSize={fontSize} />
                  ) : (
                    <AlertsPanel
                      fontSize={fontSize}
                      alerts={alerts}
                      quotes={quotes}
                      onSelect={handleSelectAlert}
                      onRemove={removeAlert}
                      onReset={resetAlert}
                      onAdd={() => {
                        setEditAlertItem(null);
                        setAlertOpen(true);
                      }}
                      onEdit={(item) => {
                        setEditAlertItem(item);
                        setAlertOpen(true);
                      }}
                    />
                  )}
                </div>

                {inDesktopNews && (
                  <button
                    type="button"
                    className="web-audit-control shrink-0 border-t border-border bg-background px-3 py-2 text-left font-medium hover:bg-muted focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    aria-expanded={bottomVisible}
                    aria-controls="chart-symbol-details"
                    onClick={() => setNewsDetailsExpanded((value) => !value)}
                  >
                    <span aria-hidden="true" className="mr-2">{bottomVisible ? "▾" : "▸"}</span>
                    {t("frontendAudit.symbolDetails")}
                  </button>
                )}

                {/* Panel Resizer Handle */}
                {bottomVisible && <div
                  data-testid="sidebar-bottom-resizer"
                  onMouseDown={handleResizeBottomMouseDown}
                  {...(desktopWeb && {
                    role: "separator", tabIndex: 0, "aria-orientation": "horizontal",
                    "aria-label": t("frontendAudit.detailsHeight"), "aria-controls": "chart-symbol-details",
                    "aria-valuemin": 100, "aria-valuemax": 600, "aria-valuenow": bottomHeight,
                    onKeyDown: (e) => handleResizeKey(e, bottomHeight, setBottomHeight, 100, "ArrowDown", "ArrowUp"),
                  })}
                  className="h-2 bg-[#2a2e39] hover:bg-[#2962ff] focus-visible:bg-[#2962ff] focus-visible:outline focus-visible:outline-ring cursor-ns-resize transition-colors relative shrink-0 group flex items-center justify-center border-t border-b border-[#1e222d]"
                  title={t("chart.dragResizeBottom")}
                >
                  <div className="w-8 h-1 rounded-full bg-[#50535e] group-hover:bg-white transition-colors" />
                  <div className="absolute inset-x-0 -top-1 -bottom-1 cursor-ns-resize" />
                </div>}

                {/* Bottom Symbol Details & News Panel */}
                <div
                  id="chart-symbol-details"
                  hidden={!bottomVisible}
                  style={{ height: `${bottomHeight}px` }}
                  className="shrink-0 overflow-y-auto tv-scroll bg-background"
                >
                  <SymbolDetails symbol={symbol} quote={quotes[symbol]} />
                  <SymbolNews symbol={symbol} fontSize={fontSize} reducedMotion={desktopWeb} />
                </div>
              </aside>
            )}
            <RightRail
              desktopWeb={desktopWeb}
              active={rail}
              onSelect={(id) => setRail((prev) => (prev === id ? null : id))}
              badges={{ alerts: triggeredCount }}
              onOpenAuth={() => setAuthOpen(true)}
              theme={theme}
              onToggleTheme={toggleTheme}
              fontSize={fontSize}
              onFontSizeChange={setFontSize}
              subStatus={subStatus}
              onOpenPaywall={() => setPaywallManualOpen(true)}
              onCheckStatus={fetchStatus}
            />
          </div>
        </>
      )}

      {/* Shared Modals */}
      <AuthDialog webChart={!isNativeMobileApp()} open={authOpen} onOpenChange={setAuthOpen} message={authMessage} />
      <ListNameDialog open={!!listDialog} onOpenChange={(o) => !o && setListDialog(null)} mode={listDialog} list={watchlist.active} onSubmit={onListSubmit} />
      <AlertDialog
        open={alertOpen}
        onOpenChange={(o) => {
          setAlertOpen(o);
          if (!o) setEditAlertItem(null);
        }}
        symbol={symbol}
        currentPrice={quotes[symbol]?.price}
        initialPrice={alertInitialPrice}
        paneKind={alertTargetPane}
        editAlert={editAlertItem}
        onCreate={handleCreateAlert}
        onUpdate={handleUpdateAlert}
        user={user}
        onRequireAuth={requireAuth}
      />
      <SymbolSearch
        isMobile={isMobile}
        open={searchOpen}
        addFromResult={!searchFromChart}
        onOpenChange={(open) => {
          setSearchOpen(open);
          if (!open) {
            setSearchFromChart(false);
            setTargetSection(null);
          }
        }}
        onSelect={(nextSymbol) => {
          setSymbol(nextSymbol);
          if (isMobile) setMobileTab("chart");
        }}
        onAdd={addToWatchlist}
        has={watchlist.has}
      />
      {settingsId && (
        <IndicatorSettingsDialog
          id={settingsId}
          params={params}
          onApply={(updated) => {
            setStoredParams(updated);
            toast.success(t("indicators.updatedToast"));
          }}
          onClose={() => setSettingsId(null)}
        />
      )}
      <PaywallModal
        open={(showPaywall && !dismissedAutoPaywall) || paywallManualOpen}
        allowGuestDismiss={Boolean(accountUser && !user)}
        subStatus={subStatus}
        offerings={offerings}
        onSync={syncRevenueCat}
        onClose={() => {
          setDismissedAutoPaywall(true);
          setPaywallManualOpen(false);
        }}
      />

      {/* Workspace Menu Popover & Dialogs */}
      <WorkspacePopover
        key={webWorkspaces || !user ? (user?.user_id || "guest") : undefined}
        readOnly={!user}
        open={workspaceMenuOpen}
        onClose={closeWorkspaceMenu}
        restoreFocus={restoreWorkspaceFocus}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={handleSelectWorkspace}
        onNewWorkspace={handleRequestNewWorkspace}
        onSaveAsWorkspace={handleRequestSaveAsWorkspace}
        onRenameWorkspace={handleRenameWorkspace}
        onDeleteWorkspace={handleRequestDeleteWorkspace}
        user={user}
        anchorEl={workspaceMenuAnchor}
      />
      {webWorkspaces ? (
        <>
          <WebWorkspaceNameDialog key={`new-${user?.user_id || "guest"}`} mode="new" open={newWorkspaceDialogOpen} onOpenChange={setNewWorkspaceDialogOpen} onSubmit={handleCreateWorkspace} restoreFocus={restoreWorkspaceFocus} />
          <WebWorkspaceNameDialog key={`copy-${user?.user_id || "guest"}`} mode="copy" open={saveAsDialogOpen} onOpenChange={setSaveAsDialogOpen} currentName={currentWorkspace?.name || t("workspaces.defaultName")} onSubmit={handleSaveAsWorkspace} restoreFocus={restoreWorkspaceFocus} />
        </>
      ) : (
        <>
          <NewWorkspaceDialog
            open={newWorkspaceDialogOpen}
            onOpenChange={setNewWorkspaceDialogOpen}
            onCreate={handleCreateWorkspace}
          />
          <SaveAsWorkspaceDialog
            open={saveAsDialogOpen}
            onOpenChange={setSaveAsDialogOpen}
            currentName={currentWorkspace?.name || "Default"}
            onSaveAs={handleSaveAsWorkspace}
          />
        </>
      )}
      <DeleteWorkspaceDialog
        restoreFocus={webWorkspaces ? restoreWorkspaceFocus : undefined}
        open={!!deleteWorkspaceTarget}
        onOpenChange={(open) => !open && setDeleteWorkspaceTarget(null)}
        workspace={deleteWorkspaceTarget}
        isActive={deleteWorkspaceTarget?.id === activeWorkspaceId}
        onConfirm={handleConfirmDeleteWorkspace}
      />
      {/* Mobile News Detail Bottom Sheet */}
      <MobileNewsSheet
        nativeAppearance={nativeMobile}
        theme={theme}
        item={selectedMobileNews}
        fontSize={fontSize}
        open={Boolean(selectedMobileNews)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedMobileNews(null);
        }}
        onSelectSymbol={(sym) => {
          setSymbol(sym);
          setSelectedMobileNews(null);
        }}
      />
    </div>
  );
}

