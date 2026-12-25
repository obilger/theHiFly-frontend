import { fetchMarket } from "@/lib/marketFetch";
import { memo, useEffect, useRef, useState, useCallback, useImperativeHandle, forwardRef } from "react";
import { VelaWorkspace } from "@luxalgo/vela/workspace";
import { BinanceProvider } from "@luxalgo/vela/providers/binance";
import { CoinbaseProvider } from "@luxalgo/vela/providers/coinbase";
import { registerWidgetAction, registerRendererDefaults } from "@luxalgo/vela";
import { PineEngine } from "@luxalgo/vela-pinets";
import { YahooFinanceProvider } from "./YahooFinanceProvider";
import { displaySymbol, fmtPrice } from "@/lib/format";
import { useTranslation } from "@/i18n/LanguageContext";
import { ChevronDown, Layers, Save } from "lucide-react";
import "./PineScriptIndicatorPicker";
import { addPineScriptIfMissing } from "./pineWorkspaceScripts";

// Reapply the selected theme after the workspace becomes visible (mobile starts with
// the chart mounted behind the Watchlist tab). Keep pane separators subdued in dark mode.
const applyWorkspaceTheme = (workspace, theme) => {
  if (!workspace) return;
  const resolvedTheme = theme === "light" ? "light" : "dark";
  try {
    workspace.setTheme?.(resolvedTheme);
  } catch (error) {
    console.warn("Failed to apply theme to VelaWorkspace:", error);
  }

  const palette = resolvedTheme === "dark"
    ? { background: "#151619", textColor: "#b2b5be", borderColor: "#252a34" }
    : { background: "#ffffff", textColor: "#1e293b", borderColor: "#d4dae3" };
  const cells = typeof workspace.cells === "function" ? workspace.cells() : [];
  (cells || []).forEach((cell) => {
    try {
      // A saved rendererConfig can contain an old/light plot background. The app
      // theme must win over that persisted chart cosmetics document on every restore.
      // priceScale.borderColor drives both the right price axis and bottom time axis.
      cell?.chart?.renderer?.applyConfig?.({
        layout: {
          background: palette.background,
          textColor: palette.textColor,
        },
        priceScale: { borderColor: palette.borderColor },
        panes: { separatorColor: palette.borderColor },
      });
    } catch (error) {
      console.warn("Failed to apply pane separator color:", error);
    }
  });
};

// Set default gridlines to false so charts do not show white grid lines in dark/light mode
try {
  if (typeof registerRendererDefaults === "function") {
    registerRendererDefaults({ gridlines: false });
  }
} catch {
  // ignore
}

class SafePineEngine extends PineEngine {
  execute(req, handlers) {
    const wrapBars = (raw) => {
      if (!Array.isArray(raw) || raw.length === 0) {
        const now = Math.floor(Date.now() / 3600000) * 3600000;
        return [
          { time: now - 3600000, openTime: now - 3600000, closeTime: now, open: 1, high: 1, low: 1, close: 1, volume: 1 },
          { time: now, openTime: now, closeTime: now + 3600000, open: 1, high: 1, low: 1, close: 1, volume: 1 },
        ];
      }
      return raw
        .map((b) => {
          if (!b) return null;
          const ot = b.openTime ?? b.time ?? Date.now();
          const ct = b.closeTime ?? ot + 3600000;
          return {
            ...b,
            openTime: ot,
            closeTime: ct,
            time: ot,
            open: b.open ?? 0,
            high: b.high ?? 0,
            low: b.low ?? 0,
            close: b.close ?? 0,
            volume: b.volume ?? 0,
          };
        })
        .filter(Boolean);
    };

    const origGetBars = req.getBars;
    if (origGetBars) {
      req.getBars = () => wrapBars(origGetBars());
    }
    if (req.bars) {
      if (typeof req.bars === "function") {
        const origBars = req.bars;
        req.bars = () => wrapBars(origBars());
      } else {
        req.bars = wrapBars(req.bars);
      }
    }
    return super.execute(req, handlers);
  }
}

export const formatVelaSymbol = (sym) => {
  if (!sym || typeof sym !== "string") return "yahoo:BTC-USD";
  const trimmed = sym.trim();
  if (!trimmed) return "yahoo:BTC-USD";
  return trimmed.includes(":") ? trimmed : `yahoo:${trimmed}`;
};

export const normalizeVelaState = (rawState, currentSymbol, { preserveSelectedSymbolOnRestore = false } = {}) => {
  if (!rawState || typeof rawState !== "object") return rawState;
  const targetSymbol = formatVelaSymbol(currentSymbol);
  const cloned = { ...rawState };
  if (Array.isArray(cloned.charts)) {
    cloned.charts = cloned.charts.map((c, index) => {
      if (!c || typeof c !== "object") return c;
      if (index === 0 && preserveSelectedSymbolOnRestore) {
        // The native workspace has a single visible chart. Do not start a
        // market load for the saved ticker and try to override it afterward.
        return { ...c, symbol: targetSymbol, provider: targetSymbol.split(":", 1)[0] };
      }
      const existingSymbol = typeof c.symbol === "string" ? c.symbol.trim() : "";
      return {
        ...c,
        symbol: existingSymbol ? formatVelaSymbol(existingSymbol) : targetSymbol,
      };
    });
  }
  return cloned;
};

export const captureRelevantState = (workspace, activePineScript, indicators, storedParams, pineScripts = []) => {
  if (!workspace) return "";
  try {
    const wsState = typeof workspace.getState === "function" ? workspace.getState() : {};
    const cellsList = typeof workspace.cells === "function" ? workspace.cells() : workspace.cells;
    const cell = cellsList?.[0];
    const dehydrated = typeof cell?.dehydrate === "function" ? cell.dehydrate() : {};

    return JSON.stringify({
      timeframeFavorites: wsState.timeframeFavorites || [],
      favorites: wsState.favorites || [],
      // Panel visibility is part of the saved workspace (e.g. panels.open = "objects").
      // Include it in the dirty snapshot so closing/opening Object Tree enables Save.
      panels: wsState.panels || null,
      timeframe: dehydrated.timeframe || cell?.timeframe || wsState.charts?.[0]?.timeframe || "",
      rendererConfig: dehydrated.rendererConfig || wsState.charts?.[0]?.rendererConfig || null,
      drawings: dehydrated.drawings || [],
      chartIndicators: dehydrated.indicators || [],
      propIndicators: indicators || null,
      priceStyle: dehydrated.priceStyle ?? cell?.priceStyle ?? 0,
      trackSizes: wsState.trackSizes || {},
      activePineScript: activePineScript || "",
      pineScripts: (pineScripts || []).map((item) => ({ id: item.id, title: item.title, code: item.code, overlay: item.overlay })),
      storedParams: storedParams || null,
    });
  } catch (_) {
    return "";
  }
};

export const MainChart = memo(forwardRef(({
  symbol,
  interval,
  activePineScript,
  pineScripts = [],
  pineRunRequest = null,
  desktopWeb = false,
  onSaveWorkspace,
  readOnlyWorkspace = false,
  currentWorkspaceName = "Default",
  onOpenWorkspaceMenu,
  onOpenSymbolSearch,
  isPineEditorOpen,
  onOpenAlert,
  alerts = [],
  flashedAlert,
  onRemoveAlert,
  onUpdateAlert,
  velaState,
  workspaceLoaded = false,
  onCrosshairPriceChange,
  theme,
  user,
  indicators,
  storedParams,
  onPineScriptRemoved,
  canUsePineScript = true,
  isMobile = false,
  nativeTabletWorkspaceControls = false,
  workspaceMenuOpen = false,
  preserveSelectedSymbolOnRestore = false,
  knownSymbols = [],
}, ref) => {
  const containerRef = useRef(null);
  const { t } = useTranslation();

  // Vela renders desktop dropdowns in a body-level portal. Mark only the
  // desktop chart session so its menu popper can be layered above the canvas.
  // Mobile keeps its existing Vela layers and pointer behavior untouched.
  useEffect(() => {
    if (isMobile || typeof document === "undefined") return undefined;
    document.body.classList.add("vela-desktop-chart-ui");
    return () => document.body.classList.remove("vela-desktop-chart-ui");
  }, [isMobile]);
  const workspaceRef = useRef(null);
  const yahooProviderRef = useRef(null);
  const lastPineRunIdRef = useRef(null);
  const restoredPineScriptIdsRef = useRef(new Set());
  const pineScriptHandlesRef = useRef(new Map());
  const pineScriptRemovedRef = useRef(onPineScriptRemoved);
  pineScriptRemovedRef.current = onPineScriptRemoved;

  const [isDirty, setIsDirty] = useState(false);
  const [tabletSaving, setTabletSaving] = useState(false);
  const tabletSaveInFlight = useRef(false);
  const baselineStateRef = useRef(null);

  const saveWorkspaceRef = useRef(onSaveWorkspace);
  saveWorkspaceRef.current = onSaveWorkspace;

  useImperativeHandle(ref, () => ({
    getWorkspace: () => workspaceRef.current,
    getActiveChart: () => workspaceRef.current?.cells?.()[0],
    refreshTheme: () => applyWorkspaceTheme(workspaceRef.current, theme),
    openSettings: (section = "Canvas") => {
      try {
        const container = containerRef.current;
        if (container) {
          const mbBtn = container.querySelector(".vela-mb-settings") || container.querySelector(".vela-bb-settings");
          if (mbBtn) {
            mbBtn.click();
            return true;
          }
        }
        const cell = workspaceRef.current?.cells?.()[0];
        if (cell?.chart?.renderer?.openSettingsDialog) {
          cell.chart.renderer.openSettingsDialog(section);
          return true;
        }
        if (cell?.openSettings) {
          cell.openSettings(section);
          return true;
        }
        if (cell?.chart?.openSettings) {
          cell.chart.openSettings(section);
          return true;
        }
      } catch (err) {
        console.warn("Failed to open chart settings dialog:", err);
      }
      return false;
    },
  }));

  const currentWorkspaceNameRef = useRef(currentWorkspaceName);
  currentWorkspaceNameRef.current = currentWorkspaceName;

  const openWorkspaceMenuRef = useRef(onOpenWorkspaceMenu);
  openWorkspaceMenuRef.current = onOpenWorkspaceMenu;

  const openAlertRef = useRef(onOpenAlert);
  openAlertRef.current = onOpenAlert;

  const openSymbolSearchRef = useRef(onOpenSymbolSearch);
  openSymbolSearchRef.current = onOpenSymbolSearch;

  const symbolRef = useRef(symbol);
  symbolRef.current = symbol;

  const handleSave = useCallback(async () => {
    if (readOnlyWorkspace || !workspaceRef.current) return;
    try {
      let currentVelaState = null;
      if (typeof workspaceRef.current.getState === "function") {
        currentVelaState = workspaceRef.current.getState();
      }
      const success = await saveWorkspaceRef.current?.(currentVelaState);
      if (success) {
        baselineStateRef.current = captureRelevantState(
          workspaceRef.current,
          activePineScript,
          indicators,
          storedParams,
          pineScripts
        );
        setIsDirty(false);
      }
    } catch (e) {
      console.error("Error saving workspace:", e);
    }
  }, [activePineScript, indicators, storedParams, pineScripts, readOnlyWorkspace]);

  const handleTabletSave = useCallback(async () => {
    if (!isDirty || tabletSaveInFlight.current) return;
    tabletSaveInFlight.current = true;
    setTabletSaving(true);
    try {
      await handleSave();
    } finally {
      tabletSaveInFlight.current = false;
      setTabletSaving(false);
    }
  }, [handleSave, isDirty]);

  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;

  const triggerCheckDirty = useCallback(() => {
    if (!workspaceRef.current || !baselineStateRef.current) return;
    const currentState = captureRelevantState(
      workspaceRef.current,
      activePineScript,
      indicators,
      storedParams,
      pineScripts
    );
    if (currentState && baselineStateRef.current) {
      setIsDirty(currentState !== baselineStateRef.current);
    }
  }, [activePineScript, indicators, storedParams, pineScripts]);
  const triggerCheckDirtyRef = useRef(triggerCheckDirty);
  triggerCheckDirtyRef.current = triggerCheckDirty;

  // Register widget actions inside Vela Workspace (topbar and right-click body context menu)
  useEffect(() => {
    // The React workspace controls own the native surfaces. The tablet's
    // chart column can use Vela's mobile bar even when React uses desktop layout.
    const unregisterSave = isMobile || nativeTabletWorkspaceControls || readOnlyWorkspace ? null : registerWidgetAction({
      id: "vela-save-workspace",
      label: currentWorkspaceName || "Default",
      target: "topbar",
      align: "right",
      order: 10,
      run: () => {
        handleSaveRef.current?.();
      },
    });

    // Avoid duplicating native controls in Vela's topbar or three-dot menu.
    const unregisterWorkspaceMenuTrigger = isMobile || nativeTabletWorkspaceControls ? null : registerWidgetAction({
      id: "vela-workspace-menu-trigger",
      label: readOnlyWorkspace ? `${currentWorkspaceName} ▼` : "▼",
      target: "topbar",
      align: "right",
      order: 11,
      run: () => {
        const triggerBtn = containerRef.current?.querySelector("button[data-widget-id='vela-workspace-menu-trigger']") ||
          containerRef.current?.querySelector(".vela-workspace-menu-btn");
        openWorkspaceMenuRef.current?.(triggerBtn);
      },
    });

    // Keep Vela's native symbol control in its original top-left position and
    // appearance, but route its click to TradingCharts' shared Yahoo search.
    // Capture the click before Vela's own handler (which opens its native picker).
    const handleNativeSymbolClick = (event) => {
      const control = event.target?.closest?.("button, [role='button']");
      if (!control || !containerRef.current?.contains(control)) return;

      const label = (control.textContent || "").replaceAll(" ", "").toUpperCase();
      const current = [
        displaySymbol(symbolRef.current),
        symbolRef.current,
        formatVelaSymbol(symbolRef.current),
      ].filter(Boolean).map((value) => String(value).replaceAll(" ", "").toUpperCase());
      const isSymbolControl = current.some((value) => value && label.startsWith(value));
      if (!isSymbolControl) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      openSymbolSearchRef.current?.();
    };
    const chartContainer = containerRef.current;
    chartContainer?.addEventListener("click", handleNativeSymbolClick, true);

    const unregisterAddAlertContext = registerWidgetAction({
      id: "vela-context-add-alert",
      label: `Add alert on ${displaySymbol(symbol)}...`,
      target: "context:body",
      run: (ctx) => {
        const pointerPrice = ctx?.pointer?.price ?? ctx?.crosshair?.price;
        const rawKind = ctx?.pointer?.paneKind ?? ctx?.paneKind ?? ctx?.pane?.kind ?? ctx?.lastPane?.kind;
        let resolvedTarget = "Price";
        if (rawKind && typeof rawKind === "string" && rawKind.toLowerCase() !== "price") {
          const k = rawKind.toUpperCase();
          if (k.includes("RSI")) resolvedTarget = "RSI";
          else if (k.includes("MACD")) resolvedTarget = "MACD";
          else if (k.includes("VOL")) resolvedTarget = "Volume";
          else if (k.includes("MA")) resolvedTarget = "Moving Average";
          else resolvedTarget = k;
        }
        openAlertRef.current?.(pointerPrice, resolvedTarget);
      },
    });

    return () => {
      try {
        unregisterSave?.();
        unregisterWorkspaceMenuTrigger?.();
        chartContainer?.removeEventListener("click", handleNativeSymbolClick, true);
        unregisterAddAlertContext?.();
      } catch (_) {}
    };
  }, [symbol, currentWorkspaceName, isMobile, nativeTabletWorkspaceControls, readOnlyWorkspace]);

  // Initialize VelaWorkspace once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialSymbol = formatVelaSymbol(symbol);

    const handleContextLost = (e) => {
      e.preventDefault();
      console.warn("WebGL context lost on VelaWorkspace canvas, attempting automatic restoration...");
    };

    const handleContextRestored = () => {
      console.info("WebGL context restored successfully on VelaWorkspace canvas.");
    };

    el.addEventListener("webglcontextlost", handleContextLost, false);
    el.addEventListener("webglcontextrestored", handleContextRestored, false);

    try {
      el.innerHTML = "";

      const yahooProvider = new YahooFinanceProvider(knownSymbols);
      yahooProviderRef.current = yahooProvider;
      const workspace = new VelaWorkspace(el, {
        layout: false,
        drawingToolbar: true,
        topbar: {
          left: ["timeframes", "style", "layout", "indicators", "actions", "undo-redo"],
          right: ["actions", "panels", "screenshot"],
        },
        bottombar: true,
        // Yahoo candle requests do not support extended-hours data (SR #514).
        // Keep the entire Trading session group out of every cell's Settings.
        settings: { hidden: ["trading-session"] },
        symbol: initialSymbol,
        timeframe: interval === "1D" ? "D" : interval === "1W" ? "W" : "60",
        live: true,
        theme: theme === "light" ? "light" : "dark",
        providers: {
          binance: () => new BinanceProvider(),
          coinbase: () => new CoinbaseProvider(),
          yahoo: () => yahooProvider,
        },
        persist: false,
      });

      workspaceRef.current = workspace;

      // Immediately synchronize theme on workspace instantiation
      applyWorkspaceTheme(workspace, theme);

      // Explicitly disable gridlines on the cell renderer
      try {
        const cell = workspace.cells?.()[0];
        if (cell?.chart?.renderer?.set) {
          cell.chart.renderer.set("gridlines", false);
        }
      } catch (e) {
        console.warn("Failed to set gridlines to false on initial cell renderer:", e);
      }

      // Intercept and silence Vela toasts for empty symbols or unresolvable empty providers
      if (typeof workspace.toast === "function") {
        const origWorkspaceToast = workspace.toast.bind(workspace);
        workspace.toast = (message, kind = "info", durationMs = 3000) => {
          if (typeof message === "string" && message.includes('No registered provider serves ""')) {
            return;
          }
          return origWorkspaceToast(message, kind, durationMs);
        };
      }
      if (workspace.toastHost && typeof workspace.toastHost.show === "function") {
        const origToastShow = workspace.toastHost.show.bind(workspace.toastHost);
        workspace.toastHost.show = (message, type = "info", ms = 3000) => {
          if (typeof message === "string" && message.includes('No registered provider serves ""')) {
            return;
          }
          return origToastShow(message, type, ms);
        };
      }

      // Subscribe to crosshair movement to track cursor price
      try {
        const cell = workspace.cells?.()[0];
        if (cell && typeof cell.onCrosshairMove === "function") {
          cell.onCrosshairMove((e) => {
            if (e && e.price != null && !isNaN(e.price)) {
              onCrosshairPriceChange?.(e.price, e.paneKind);
            }
          });
        }
      } catch (_) {}

      // Subscribe to drawing movement/modification events to dynamically update alert thresholds
      try {
        const cell = workspace.cells?.()[0];
        const chart = cell?.chart;
        if (chart && chart.drawings) {
          const checkDrawingUpdate = (id, anchors) => {
            if (id && typeof id === "string" && id.startsWith("alert_draw_")) {
              const alertId = id.slice("alert_draw_".length);
              const newPrice = anchors?.[0]?.price;
              if (alertId && newPrice != null && !isNaN(newPrice) && newPrice > 0) {
                updateAlertRef.current?.(alertId, { price: newPrice });
              }
            }
          };

          if (typeof chart.drawings.on === "function") {
            chart.drawings.on("drawing:moved", (e) => checkDrawingUpdate(e?.id, e?.anchors));
            chart.drawings.on("drawing:updated", (e) => checkDrawingUpdate(e?.id, e?.anchors));
          }
        }
      } catch (_) {}

      if (velaState) {
        try {
          const safeState = normalizeVelaState(velaState, symbolRef.current || symbol, { preserveSelectedSymbolOnRestore });
          workspace.applyState(safeState);
          // Keep the existing responsive-web behavior; the native app already
          // supplied the right market to applyState before it starts loading.
          if (isMobile && !preserveSelectedSymbolOnRestore) {
            const cell = workspace.cells?.()[0];
            cell?.setSymbol?.(formatVelaSymbol(symbolRef.current || symbol));
          }
        } catch (_) {}
      }

      // Register PineEngine for PineScript support on cell chart if allowed
      if (canUsePineScript) {
        try {
          const cell = workspace.cells?.()[0];
          const chart = cell?.chart;
          if (chart && typeof chart.registerEngine === "function") {
            chart.registerEngine("pine", new SafePineEngine());
          }
        } catch (err) {
          console.warn("Failed to register PineEngine:", err);
        }
      }

      // Subscribe to workspace events for dirty detection
      workspace.on("state:changed", () => {
        triggerCheckDirtyRef.current?.();
      });

      try {
        const cell = workspace.cells?.()[0];
        const chart = cell?.chart;
        if (chart && typeof chart.on === "function") {
          chart.on("drawing:created", () => triggerCheckDirtyRef.current?.());
          chart.on("drawing:edited", () => triggerCheckDirtyRef.current?.());
          chart.on("drawing:removed", () => triggerCheckDirtyRef.current?.());
          chart.on("price-style:changed", () => triggerCheckDirtyRef.current?.());
          chart.on("indicators:changed", () => triggerCheckDirtyRef.current?.());
          // Keep the app's PineScript ledger in sync with removals made in any Vela UI,
          // including the indicator legend's close button and the Object tree.
          const rememberPineScriptHandle = (id) => {
            const handle = chart.indicators?.().find((item) => item.id === id);
            if (handle?.source) {
              pineScriptHandlesRef.current.set(id, {
                id,
                code: handle.source,
                title: handle.title || "PineScript",
              });
            }
          };
          chart.indicators?.().forEach((handle) => {
            if (handle?.source) {
              pineScriptHandlesRef.current.set(handle.id, {
                id: handle.id,
                code: handle.source,
                title: handle.title || "PineScript",
              });
            }
          });
          chart.on("indicator:added", (event) => {
            if (event?.id) rememberPineScriptHandle(event.id);
          });
          chart.on("indicator:removed", (event) => {
            const removed = event?.id ? pineScriptHandlesRef.current.get(event.id) : null;
            if (event?.id) pineScriptHandlesRef.current.delete(event.id);
            if (removed?.code) pineScriptRemovedRef.current?.(removed);
            triggerCheckDirtyRef.current?.();
          });
          chart.on("market:changed", () => triggerCheckDirtyRef.current?.());
          chart.on("viewport:changed", () => triggerCheckDirtyRef.current?.());
        }
      } catch (_) {}

      const handleUserInteraction = () => {
        setTimeout(() => triggerCheckDirtyRef.current?.(), 50);
        setTimeout(() => triggerCheckDirtyRef.current?.(), 600);
      };

      el.addEventListener("pointerup", handleUserInteraction);
      el.addEventListener("click", handleUserInteraction);
      el.addEventListener("mouseup", handleUserInteraction);
    } catch (e) {
      console.error("Vela workspace initialization error:", e);
    }

    return () => {
      el.removeEventListener("webglcontextlost", handleContextLost);
      el.removeEventListener("webglcontextrestored", handleContextRestored);

      if (workspaceRef.current) {
        try {
          workspaceRef.current.destroy?.();
          workspaceRef.current = null;
        } catch (_) {}
      }
      if (el) {
        el.innerHTML = "";
      }
    };
  }, []);

  // Keep Vela's listing-prefix index in sync with the active symbol. Re-registering
  // rebuilds only the provider index; it does not recreate the workspace/WebGL chart.
  const knownSymbolsKey = Array.isArray(knownSymbols) ? knownSymbols.join("\\0") : "";
  useEffect(() => {
    const provider = yahooProviderRef.current;
    if (!provider?.setSymbols || !provider.setSymbols(knownSymbols)) return;
    const chart = workspaceRef.current?.cells?.()[0]?.chart;
    try {
      chart?.data?.registerProvider?.("yahoo", provider);
    } catch (error) {
      console.warn("Failed to refresh Yahoo listing metadata in Vela:", error);
    }
  }, [knownSymbolsKey]);

  // Initialize or update baseline state snapshot after workspace / state settles
  useEffect(() => {
    if (!workspaceRef.current) return;
    const timer = setTimeout(() => {
      if (workspaceRef.current) {
        baselineStateRef.current = captureRelevantState(
          workspaceRef.current,
          activePineScript,
          indicators,
          storedParams,
          pineScripts
        );
        setIsDirty(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [velaState, user]);

  // Check dirty state when activePineScript, indicators, storedParams, or user change
  useEffect(() => {
    triggerCheckDirty();
  }, [activePineScript, indicators, storedParams, pineScripts, user, triggerCheckDirty]);
  // Update theme when theme prop changes
  useEffect(() => {
    if (!workspaceRef.current) return;
    applyWorkspaceTheme(workspaceRef.current, theme);
  }, [theme]);

  // Apply saved Vela state when restored from backend user workspace
  useEffect(() => {
    if (!workspaceRef.current || !velaState) return;
    try {
      const workspace = workspaceRef.current;
      const safeState = normalizeVelaState(velaState, symbolRef.current || symbol, { preserveSelectedSymbolOnRestore });
      workspace.applyState(safeState);
      if (isMobile && !preserveSelectedSymbolOnRestore) {
        const cell = workspace.cells?.()[0];
        cell?.setSymbol?.(formatVelaSymbol(symbolRef.current || symbol));
      }
      applyWorkspaceTheme(workspace, theme);
    } catch (e) {
      console.warn("Failed to apply saved velaState to workspace:", e);
    }
  }, [velaState]);

  // Update symbol when props change without destroying WebGL context
  useEffect(() => {
    if (!workspaceRef.current) return;
    const velaSymbol = formatVelaSymbol(symbol);
    try {
      const workspace = workspaceRef.current;
      const cell = workspace.cells?.()[0];
      if (cell && typeof cell.setSymbol === "function") {
        cell.setSymbol(velaSymbol);
      }
    } catch (e) {
      console.error("Failed to setSymbol on VelaWorkspace cell:", e);
    }
  }, [symbol]);

  // Earnings dates/results come from Earnings API when configured, with SEC filing fallback.
  // Dividends and splits remain SEC XBRL disclosures; their filing dates are not effective dates.
  // Vela owns mark positioning, zoom/pan behavior
  // and the event popup so markers stay attached to the time axis.
  useEffect(() => {
    const rawSymbol = String(symbol || "").trim();
    const ticker = rawSymbol.includes(":") ? rawSymbol.split(":").pop() : rawSymbol;
    // Corporate event calendars apply to equities, not crypto pairs, FX pairs or indices.
    if (!ticker || ticker.startsWith("^") || /-(USD|USDT|USDC|BTC|ETH)$/i.test(ticker) || ticker.includes("=")) {
      const chart = workspaceRef.current?.cells?.()[0]?.chart;
      chart?.marks?.set?.([]);
      return undefined;
    }

    let cancelled = false;
    const chart = workspaceRef.current?.cells?.()[0]?.chart;
    if (!chart?.marks?.set || !chart?.marks?.defineGroup) return undefined;

    chart.marks
      .defineGroup({ id: "earnings", label: "Earnings" })
      .defineGroup({ id: "dividends", label: "Dividends" })
      .defineGroup({ id: "splits", label: "Splits" });

    const formatNumber = (value, maximumFractionDigits = 2) => {
      if (value == null || !Number.isFinite(Number(value))) return "N/A";
      return Number(value).toLocaleString(undefined, { maximumFractionDigits });
    };
    const formatMoney = (value) => {
      if (value == null || !Number.isFinite(Number(value))) return "N/A";
      const number = Number(value);
      const abs = Math.abs(number);
      if (abs >= 1e12) return `${(number / 1e12).toFixed(2)} T`;
      if (abs >= 1e9) return `${(number / 1e9).toFixed(2)} B`;
      if (abs >= 1e6) return `${(number / 1e6).toFixed(2)} M`;
      return formatNumber(number, 2);
    };
    const formatDate = (value) => {
      if (!value) return "N/A";
      const date = new Date(`${value}T00:00:00Z`);
      return Number.isNaN(date.getTime()) ? "N/A" : date.toLocaleDateString(undefined, {
        year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
      });
    };
    const field = (label, value) => ({ type: "field", label, value: String(value ?? "N/A") });

    fetchMarket(`/api/market/corporate-events?symbol=${encodeURIComponent(ticker)}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Corporate events request failed (${response.status})`);
        return response.json();
      })
      .then((payload) => {
        if (cancelled || !chart?.marks?.set) return;
        const marks = (Array.isArray(payload.events) ? payload.events : []).flatMap((event) => {
          const timestamp = Date.parse(`${event.date}T00:00:00Z`);
          if (!Number.isFinite(timestamp)) return [];
          const contentItems = [field("Date", formatDate(event.date))];
          if (event.source) contentItems.push(field("Source", event.source));
          if (event.note) contentItems.push(field("Data note", event.note));
          if (event.sourceUrl) contentItems.push(field("Source URL", event.sourceUrl));
          let letter = "E";
          let group = "earnings";
          const color = "#3B82F6";
          let tooltip = `Earnings · ${formatDate(event.date)}`;
          let title = "Earnings";

          if (event.type === "earnings") {
            if (event.reportingTime) {
              const reportingTime = {
                "time-after-hours": "After market close",
                "time-pre-market": "Before market open",
              }[event.reportingTime] || event.reportingTime;
              contentItems.push(field("Reporting time", reportingTime));
            }
            if (event.period) contentItems.push(field("Period ending", formatDate(event.period) === "N/A" ? event.period : formatDate(event.period)));
            if (event.epsActual != null) contentItems.push(field("EPS reported", formatNumber(event.epsActual, 3)));
            if (event.epsEstimated != null) contentItems.push(field("EPS estimate", formatNumber(event.epsEstimated, 3)));
            if (event.epsActual != null && event.epsEstimated != null) {
              const surprise = Number(event.epsActual) - Number(event.epsEstimated);
              const percent = Number(event.epsEstimated) !== 0 ? surprise / Math.abs(Number(event.epsEstimated)) * 100 : null;
              contentItems.push(field("EPS surprise", `${surprise > 0 ? "+" : ""}${formatNumber(surprise, 3)}${percent == null ? "" : ` (${percent > 0 ? "+" : ""}${formatNumber(percent, 2)}%)`}`));
            }
            if (event.revenueActual != null) contentItems.push(field("Revenue reported", formatMoney(event.revenueActual)));
            if (event.revenueEstimated != null) contentItems.push(field("Revenue estimate", formatMoney(event.revenueEstimated)));
            if (event.revenueActual != null && event.revenueEstimated != null) {
              const surprise = Number(event.revenueActual) - Number(event.revenueEstimated);
              const percent = Number(event.revenueEstimated) !== 0 ? surprise / Math.abs(Number(event.revenueEstimated)) * 100 : null;
              contentItems.push(field("Revenue surprise", `${surprise > 0 ? "+" : ""}${formatMoney(surprise)}${percent == null ? "" : ` (${percent > 0 ? "+" : ""}${formatNumber(percent, 2)}%)`}`));
            }
            tooltip = `Earnings · ${formatDate(event.date)} · ${event.outcome === "beat" ? "Beat" : event.outcome === "miss" ? "Miss" : event.outcome === "inline" ? "In line" : "No consensus"}`;
          } else if (event.type === "dividend") {
            letter = "D";
            group = "dividends";
            title = "Dividend";
            tooltip = `Dividend disclosure · ${formatDate(event.date)}`;
            contentItems.push(field("Disclosure date", formatDate(event.date)));
            contentItems.push(field("Amount per share", event.amount == null ? "N/A" : formatNumber(event.amount, 4)));
            contentItems.push(field("Payment date", formatDate(event.paymentDate)));
            contentItems.push(field("Record date", formatDate(event.recordDate)));
            contentItems.push(field("Declaration date", formatDate(event.declarationDate)));
          } else if (event.type === "split") {
            letter = "S";
            group = "splits";
            title = "Stock split";
            tooltip = `Stock split disclosure · ${formatDate(event.date)}`;
            contentItems.push(field("Disclosure date", formatDate(event.date)));
            contentItems.push(field("Split ratio", event.ratio || "N/A"));
            if (event.numerator != null && event.denominator != null) {
              contentItems.push(field("Numerator", event.numerator));
              contentItems.push(field("Denominator", event.denominator));
            }
          } else {
            return [];
          }

          return [{
            id: String(event.id || `${group}-${timestamp}`),
            time: timestamp,
            title,
            group,
            glyph: { shape: "square", color, letter },
            tooltip,
            content: { panel: { items: contentItems } },
          }];
        });
        chart.marks.set(marks);
      })
      .catch((error) => {
        if (!cancelled) {
          console.warn("Unable to load corporate events:", error.message);
          chart?.marks?.set?.([]);
        }
      });

    return () => { cancelled = true; };
  }, [symbol]);

  const activeAlertDrawingIdsRef = useRef(new Set());
  const updateAlertRef = useRef(onUpdateAlert);
  updateAlertRef.current = onUpdateAlert;

  // Restore scripts only after the authenticated workspace GET has completed and
  // Vela has had time to apply its serialized state. Running this on every pineScripts
  // change races with explicit Add clicks and can execute the same script twice.
  useEffect(() => {
    if (!canUsePineScript) return;
    const isReadyToRun = workspaceLoaded || !user;
    if (!isReadyToRun) {
      restoredPineScriptIdsRef.current.clear();
      return;
    }

    const timer = setTimeout(() => {
      const cell = workspaceRef.current?.cells?.()[0];
      const chart = cell?.chart;
      if (!chart || typeof chart.addIndicator !== "function" || !Array.isArray(pineScripts)) {
        console.warn("PineScript restore skipped: Vela chart or PineEngine is not ready.");
        return;
      }

      pineScripts.forEach((script, index) => {
        if (!script?.code) return;
        const id = script.id || `pine-restored-${index}-${script.code}`;
        if (!desktopWeb && restoredPineScriptIdsRef.current.has(id)) return;
        try {
          if (desktopWeb) addPineScriptIfMissing(chart, script.code);
          else chart.addIndicator(script.code);
          restoredPineScriptIdsRef.current.add(id);
        } catch (e) {
          console.warn("Error restoring saved PineScript:", e);
        }
      });
    }, 700);

    return () => clearTimeout(timer);
  }, [workspaceLoaded, user, pineScripts, desktopWeb, canUsePineScript]);

  // Scripts selected from the Indicators picker are added through Vela's shell API.
  useEffect(() => {
    const handlePickerScriptAdded = () => {
      setIsDirty(true);
      setTimeout(() => triggerCheckDirtyRef.current?.(), 100);
      setTimeout(() => triggerCheckDirtyRef.current?.(), 500);
    };
    window.addEventListener("tradingcharts:pinescript-added", handlePickerScriptAdded);
    return () => window.removeEventListener("tradingcharts:pinescript-added", handlePickerScriptAdded);
  }, []);

  // Execute a new PineScript only after an explicit Add button click.
  useEffect(() => {
    if (!canUsePineScript) return;
    if (!pineRunRequest || !pineRunRequest.id || !pineRunRequest.code) return;
    if (lastPineRunIdRef.current === pineRunRequest.id) return;

    const cell = workspaceRef.current?.cells?.()[0];
    const chart = cell?.chart;
    if (!chart || typeof chart.addIndicator !== "function") return;

    lastPineRunIdRef.current = pineRunRequest.id;
    try {
      if (desktopWeb) {
        if (!addPineScriptIfMissing(chart, pineRunRequest.code)) return;
      } else chart.addIndicator(pineRunRequest.code);
      setIsDirty(true);
      setTimeout(() => triggerCheckDirty(), 100);
      setTimeout(() => triggerCheckDirty(), 500);
    } catch (e) {
      console.warn("Error running PineScript indicator on Vela chart:", e);
    }
  }, [pineRunRequest, triggerCheckDirty, desktopWeb, canUsePineScript]);

  // Dynamically update Save button active/disabled state and green dot indicator in Vela topbar DOM
  useEffect(() => {
    const container = containerRef.current;
    // The tablet buttons are React-owned; never retag unrelated Vela actions.
    if (!container || nativeTabletWorkspaceControls) return;

    const updateDomButtons = () => {
      // The chart symbol is no longer needed in the mobile toolbar: symbol
      // selection is handled from the app's shared search entry points.
      if (isMobile) {
        const currentSymbols = [
          displaySymbol(symbolRef.current),
          symbolRef.current,
          formatVelaSymbol(symbolRef.current),
        ].filter(Boolean).map((value) => String(value).replaceAll(" ", "").toUpperCase());

        container.querySelectorAll("button, [role='button']").forEach((control) => {
          const label = (control.textContent || "").replaceAll(" ", "").toUpperCase();
          if (currentSymbols.some((value) => value && label.startsWith(value))) {
            control.style.display = "none";
          }
        });
      }

      const buttons = container.querySelectorAll("button.vela-widget-action, button.vela-widget-action-left");
      let saveBtn = null;
      let menuBtn = null;
      const expectedName = currentWorkspaceNameRef.current || "Default";

      buttons.forEach((btn) => {
        const text = btn.textContent.trim();
        if (text === "▼" || (readOnlyWorkspace && text === `${expectedName} ▼`) || btn.getAttribute("data-widget-id") === "vela-workspace-menu-trigger") {
          menuBtn = btn;
        } else if (!readOnlyWorkspace && (
          text === expectedName ||
          text.startsWith(expectedName) ||
          text === "Save" ||
          btn.getAttribute("data-widget-id") === "vela-save-workspace"
        )) {
          saveBtn = btn;
        }
      });

      if (menuBtn) {
        menuBtn.classList.add("vela-workspace-menu-btn");
        menuBtn.setAttribute("data-widget-id", "vela-workspace-menu-trigger");
        menuBtn.setAttribute("title", t("workspaces.title"));
        menuBtn.setAttribute("aria-label", t("workspaces.title"));
        menuBtn.style.paddingLeft = "4px";
        menuBtn.style.paddingRight = "6px";
        menuBtn.style.fontSize = readOnlyWorkspace ? "13px" : "10px";
      }

      if (!saveBtn) return;

      saveBtn.setAttribute("data-widget-id", "vela-save-workspace");
      saveBtn.setAttribute("title", `Save workspace "${expectedName}"`);

      if (isDirty) {
        saveBtn.disabled = false;
        saveBtn.classList.remove("disabled");
        saveBtn.style.opacity = "1";
        saveBtn.style.cursor = "pointer";
        saveBtn.style.pointerEvents = "auto";
        if (!saveBtn.querySelector(".vela-save-dot")) {
          const dot = document.createElement("span");
          dot.className = "vela-save-dot";
          saveBtn.appendChild(dot);
        }
      } else {
        saveBtn.disabled = true;
        saveBtn.classList.add("disabled");
        saveBtn.style.opacity = "0.75";
        saveBtn.style.cursor = "not-allowed";
        saveBtn.style.pointerEvents = "none";
        const existingDot = saveBtn.querySelector(".vela-save-dot");
        if (existingDot) {
          existingDot.remove();
        }
      }
    };

    updateDomButtons();

    const observer = new MutationObserver(() => {
      updateDomButtons();
    });

    observer.observe(container, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [isDirty, currentWorkspaceName, isMobile, symbol, nativeTabletWorkspaceControls, readOnlyWorkspace, t]);

  return (
    <div className={`relative w-full h-full min-h-[300px] flex-1 bg-background ${nativeTabletWorkspaceControls ? "flex flex-col" : ""}`} data-testid="main-chart-container">
      {nativeTabletWorkspaceControls && (
        <div className="h-11 shrink-0 flex min-w-0 items-center justify-between gap-2 px-3 border-b border-border bg-background" role="toolbar" aria-label={t("workspaces.title")} data-testid="native-tablet-workspace-controls">
          <button
            type="button"
            data-testid="native-tablet-workspace-menu-trigger"
            data-widget-id="vela-workspace-menu-trigger"
            aria-label={t("workspaces.title")}
            aria-expanded={workspaceMenuOpen}
            onClick={(event) => onOpenWorkspaceMenu?.(event.currentTarget)}
            className="min-w-0 flex items-center gap-2 h-8 px-2.5 rounded-md bg-muted/60 hover:bg-muted text-foreground font-semibold text-sm focus-visible:outline focus-visible:outline-ring"
          >
            <Layers size={16} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{currentWorkspaceName}</span>
            <ChevronDown size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
          {!readOnlyWorkspace && <button
            type="button"
            data-testid="native-tablet-workspace-save"
            data-widget-id="vela-save-workspace"
            disabled={!isDirty || tabletSaving}
            aria-busy={tabletSaving}
            onClick={handleTabletSave}
            className="shrink-0 h-8 flex items-center gap-2 px-2.5 rounded-md text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-ring"
          >
            <Save size={16} aria-hidden="true" />
            <span>{t("workspaces.save")}</span>
            {isDirty && <span className="h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />}
          </button>}
        </div>
      )}
      <div ref={containerRef} className={`thehifly-vela-workspace w-full ${nativeTabletWorkspaceControls ? "flex-1 min-h-0 overflow-hidden" : "h-full"}`} style={nativeTabletWorkspaceControls ? undefined : { minHeight: "100%" }} />
    </div>
  );
}));

MainChart.displayName = "MainChart";
