import { getPineLibraryOwner, subscribePineLibraryOwner } from "./pineLibraryOwner";
import { BACKEND_URL } from "@/lib/backendUrl";
import { isPinePickerAllowed } from "@/lib/pineAccess";
import axios from "axios";
import { registerWidgetAction, registerWidgetAttachment } from "@luxalgo/vela/plugin";
import { Dialog } from "@luxalgo/vela/ui";
import { TEMPLATES } from "./PineEditorPanel";

const dialogs = new WeakMap();
const COMMUNITY_SCRIPTS = [
  { id: "emaRibbon", title: "EMA Ribbon", author_name: "theHiFly team", description: "Multiple exponential moving averages.", code: TEMPLATES.emaRibbon },
  { id: "rsiStrategy", title: "RSI Signal", author_name: "theHiFly team", description: "RSI oscillator with overbought and oversold levels.", code: TEMPLATES.rsiStrategy },
  { id: "simpleSma", title: "Double SMA", author_name: "theHiFly team", description: "Fast and slow simple moving averages.", code: TEMPLATES.simpleSma },
];
const getOverlay = (code) => !/\boverlay\s*=\s*false\b/i.test(code || "");
const titleFromCode = (code, fallback) => {
  const match = (code || "").match(/indicator\s*\(\s*["']([^"']+)["']/i);
  return match?.[1] || fallback || "PineScript";
};
const matches = (item, query) => !query || [item.title, item.description, item.author_name, item.name]
  .some((value) => String(value || "").toLowerCase().includes(query.toLowerCase()));

const getPalette = () => {
  // ChartPage applies the active theme to <html>; use that live state as the
  // source of truth because Vela renders its dialog outside the React subtree.
  const rootIsLight = typeof document !== "undefined"
    && document.documentElement.classList.contains("light");
  let storedIsLight = false;
  try { storedIsLight = window.localStorage.getItem("app-theme") === "light"; } catch (_) {}
  return (rootIsLight || storedIsLight) ? {
    background: "#ffffff", foreground: "#222222", muted: "#737373",
    border: "#e5e7eb", hover: "#f3f4f6", searchBg: "#ffffff",
    searchBorder: "#d1d5db", tabActive: "#222222",
  } : {
    background: "#1c1c1c", foreground: "#e5e5e5", muted: "#858585",
    border: "#333333", hover: "#292929", searchBg: "#1c1c1c",
    searchBorder: "#383838", tabActive: "#f5f5f5",
  };
};
const style = (p) => ({
  root: `min-width:min(480px,calc(100vw - 40px));max-width:640px;color:${p.foreground};background:${p.background};`,
  search: `box-sizing:border-box;width:100%;padding:13px 16px;background:${p.searchBg};border:1px solid ${p.searchBorder};border-radius:9px;color:${p.foreground};font-size:14px;outline:none;`,
  tabs: `display:flex;gap:22px;padding:12px 4px 0;border-bottom:1px solid ${p.border};overflow-x:auto;`,
  tab: `padding:10px 0 11px;border:0;border-bottom:2px solid transparent;background:transparent;color:${p.muted};font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;`,
  activeTab: `padding:10px 0 11px;border:0;border-bottom:2px solid ${p.tabActive};background:transparent;color:${p.foreground};font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;`,
  section: `padding:14px 4px 5px;color:${p.muted};font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;`,
  row: `display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 6px;border:0;border-bottom:1px solid ${p.border};background:transparent;color:${p.foreground};text-align:left;font-size:13px;font-weight:500;cursor:pointer;`,
  muted: `padding:24px 8px;text-align:center;color:${p.muted};font-size:12px;`,
});

registerWidgetAttachment({
  id: "tradingcharts.pinescript-indicator-picker",
  mount: (ctx) => {
    let activeTab = "built-in";
    let searchQuery = "";
    let nativeIndicators = [];
    let personalScripts = [];
    let communityScripts = [];
    let activeIndicators = [];
    let loading = true;
    let privateRequest = 0;
    let disposed = false;
    let bodyRef;
    let palette;
    let styles;
    let searchInput;
    let tabsNode;
    let contentNode;
    const isPineAllowed = () => isPinePickerAllowed(typeof window !== "undefined" ? window : undefined);

    const renderTabs = () => {
      if (!tabsNode) return;
      tabsNode.replaceChildren();
      const allowPine = isPineAllowed();
      const availableTabs = [["on-chart", `On chart (${activeIndicators.length})`], ["built-in", "Built-in"]];
      if (allowPine) {
        availableTabs.push(["personal", "My scripts"], ["community", "Community scripts"]);
      }
      if (!allowPine && (activeTab === "personal" || activeTab === "community")) {
        activeTab = "built-in";
      }
      availableTabs.forEach(([id, label]) => {
        const button = bodyRef.ownerDocument.createElement("button");
        button.textContent = label;
        button.style.cssText = activeTab === id ? styles.activeTab : styles.tab;
        button.addEventListener("click", () => { activeTab = id; renderTabs(); renderContent(); });
        tabsNode.appendChild(button);
      });
    };

    const addRow = (container, item, onSelect, { scriptRow = false } = {}) => {
      const button = bodyRef.ownerDocument.createElement("button");
      button.type = "button";
      button.style.cssText = styles.row;
      const leftCol = bodyRef.ownerDocument.createElement("div");
      leftCol.style.cssText = "display:flex;flex-direction:column;gap:2px;min-width:0;text-align:left;";
      const title = bodyRef.ownerDocument.createElement("span");
      title.textContent = item.title || item.name || "Untitled";
      title.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;";
      if (!scriptRow) leftCol.appendChild(title);
      if (item.author_name || scriptRow) {
        const author = bodyRef.ownerDocument.createElement("span");
        author.style.cssText = `color:${palette.muted};font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;`;
        if (scriptRow) {
          const scriptTitle = bodyRef.ownerDocument.createElement("strong");
          scriptTitle.textContent = item.title || item.name || "Untitled";
          scriptTitle.style.cssText = `color:${palette.foreground};font-weight:700;`;
          author.append(scriptTitle);
          if (item.author_name) author.append(bodyRef.ownerDocument.createTextNode(` (${item.author_name})`));
        } else {
          author.textContent = `par ${item.author_name}`;
        }
        leftCol.appendChild(author);
      }
      button.appendChild(leftCol);
      button.addEventListener("mouseenter", () => { button.style.background = palette.hover; });
      button.addEventListener("mouseleave", () => { button.style.background = "transparent"; });
      button.addEventListener("click", onSelect);
      container.appendChild(button);
    };

    const addSection = (container, label, items, emptyText, onSelect, suffix = "") => {
      if (!items.length) return;
      // The selected tab already identifies this list; don't repeat its name above it.
      items.forEach((item) => addRow(container, item, () => onSelect(item), suffix));
    };

    const refreshActiveIndicators = () => {
      const handles = typeof ctx.chart?.indicators === "function" ? ctx.chart.indicators() : [];
      activeIndicators = (handles || []).map((handle) => {
        if (handle.nativeType) {
          const native = nativeIndicators.find((entry) => entry.type === handle.nativeType) || {};
          return { ...native, id: handle.id, type: handle.nativeType, title: handle.title || native.title || handle.nativeType, handle };
        }
        return {
          id: handle.id,
          title: handle.title || titleFromCode(handle.source),
          name: handle.title || titleFromCode(handle.source),
          script: handle.source,
          code: handle.source,
          handle,
        };
      });
    };

    const showActiveIndicators = () => {
      // Show the dedicated tab after an add without forcing the list to scroll.
      activeTab = "on-chart";
      searchQuery = "";
      if (searchInput) searchInput.value = "";
      renderTabs();
      renderContent();
    };

    const addActiveRow = (container, item) => {
      const row = bodyRef.ownerDocument.createElement("div");
      row.style.cssText = styles.row + "cursor:default;";
      const title = bodyRef.ownerDocument.createElement("span");
      title.textContent = item.title || item.name || "Untitled";
      title.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;";
      const remove = bodyRef.ownerDocument.createElement("button");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${item.title || item.name || "indicator"}`);
      remove.setAttribute("title", "Remove indicator");
      remove.style.cssText = `display:flex;align-items:center;justify-content:center;flex:0 0 34px;width:34px;height:32px;border:1px solid ${palette.border};border-radius:7px;background:transparent;color:${palette.foreground};font-size:17px;cursor:pointer;`;
      remove.textContent = "🗑";
      remove.addEventListener("mouseenter", () => {
        remove.style.background = palette.hover;
        remove.style.color = "#dc2626";
        remove.style.borderColor = "#dc2626";
      });
      remove.addEventListener("mouseleave", () => {
        remove.style.background = "transparent";
        remove.style.color = palette.foreground;
        remove.style.borderColor = palette.border;
      });
      remove.addEventListener("click", () => {
        // Vela exposes removal on the actual IndicatorHandle returned by
        // chart.indicators(); the widget context has no removeIndicator API.
        const handle = item.handle
          || (typeof ctx.chart?.indicators === "function"
            ? ctx.chart.indicators().find((entry) => entry.id === item.id)
            : null);
        if (!handle || typeof handle.remove !== "function") {
          ctx.toast?.("Unable to find this indicator on the chart", "error");
          refreshActiveIndicators();
          renderTabs();
          renderContent();
          return;
        }
        try {
          handle.remove();
          refreshActiveIndicators();
          renderTabs();
          renderContent();
        } catch (error) {
          ctx.toast?.(error?.message || "Unable to remove indicator", "error");
        }
      });
      row.append(title, remove);
      container.appendChild(row);
    };

    const renderContent = () => {
      if (!contentNode || !bodyRef) return;
      contentNode.replaceChildren();
      if (loading) {
        const loadingNode = bodyRef.ownerDocument.createElement("div");
        loadingNode.textContent = "Loading indicators…";
        loadingNode.style.cssText = styles.muted;
        contentNode.appendChild(loadingNode);
        return;
      }
      const query = searchQuery.trim();
      if (activeTab === "on-chart") {
        const active = activeIndicators.filter((item) => matches(item, query));
        if (active.length) active.forEach((item) => addActiveRow(contentNode, item));
        else {
          const empty = bodyRef.ownerDocument.createElement("div");
          empty.textContent = query ? "No matching active indicators." : "No indicators on chart yet.";
          empty.style.cssText = styles.muted;
          contentNode.appendChild(empty);
        }
      } else {
        const list = activeTab === "built-in" ? nativeIndicators
          : activeTab === "personal" ? personalScripts : communityScripts;
        const filtered = list.filter((item) => matches(item, query));
        if (activeTab === "built-in") {
          addSection(contentNode, "Built-in", filtered, "", (item) => {
            try {
              ctx.addNativeIndicator(item.type);
              refreshActiveIndicators();
              showActiveIndicators();
            } catch (error) {
              ctx.toast?.(error?.message || "Unable to add indicator", "error");
            }
          });
        } else {
          if (!isPineAllowed()) {
            const disabledNotice = bodyRef.ownerDocument.createElement("div");
            disabledNotice.textContent = "PineScript scripts are disabled on mobile.";
            disabledNotice.style.cssText = styles.muted;
            contentNode.appendChild(disabledNotice);
            return;
          }
          addSection(contentNode, activeTab === "personal" ? "My scripts" : "Community scripts", filtered,
          activeTab === "personal" ? "No scripts saved in your library." : "No community scripts available.",
          (item) => {
            if (!item?.code) return;
            if (!isPineAllowed()) {
              ctx.toast?.("PineScript is disabled on mobile", "error");
              return;
            }
            const name = item.title || titleFromCode(item.code);
            const overlay = getOverlay(item.code);
            try {
              const indicatorId = `picker-pine-${item.id || name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;
              ctx.addIndicator({ id: indicatorId, name, script: item.code, language: "pine" });
              refreshActiveIndicators();
              window.dispatchEvent(new CustomEvent("tradingcharts:pinescript-added", {
                detail: { title: name, code: item.code, overlay },
              }));
              ctx.toast?.(`Added ${name}`, "success");
              showActiveIndicators();
            } catch (error) {
              ctx.toast?.(error?.message || "Unable to add PineScript", "error");
            }
          }, { scriptRow: true });
        }
      }
      if (!contentNode.childElementCount) {
        const empty = bodyRef.ownerDocument.createElement("div");
        empty.textContent = query ? "No matching indicators or scripts." : activeTab === "personal" ? "No scripts saved in your library." : activeTab === "community" ? "No community scripts available." : "No indicators available.";
        empty.style.cssText = styles.muted;
        contentNode.appendChild(empty);
      }
    };

    const load = async () => {
      const owner = getPineLibraryOwner();
      const request = ++privateRequest;
      loading = true;
      renderContent();
      try {
        const allowPine = isPineAllowed();
        const [natives, personal, community] = await Promise.all([
          ctx.chart.availableNativeIndicators(),
          allowPine && owner ? axios.get(`${BACKEND_URL}/api/user/pinescripts`).catch(() => ({ data: { scripts: [] } })) : null,
          allowPine ? axios.get(`${BACKEND_URL}/api/user/community-pinescripts`).catch(() => ({ data: { scripts: [] } })) : null,
        ]);
        if (disposed || request !== privateRequest || owner !== getPineLibraryOwner()) return;
        nativeIndicators = (natives || [])
          .filter((item) => item.supported)
          .sort((a, b) => String(a.title || a.name || a.type || "")
            .localeCompare(String(b.title || b.name || b.type || ""), undefined, {
              sensitivity: "base",
              numeric: true,
            }));
        personalScripts = isPineAllowed() ? (personal?.data?.scripts || []) : [];
        communityScripts = isPineAllowed() ? [...COMMUNITY_SCRIPTS, ...(community?.data?.scripts || [])] : [];
        refreshActiveIndicators();
        renderTabs();
      } catch (error) {
        if (!disposed && request === privateRequest) ctx.toast?.("Some indicator lists could not be loaded", "error");
      } finally {
        if (!disposed && request === privateRequest) {
          loading = false;
          renderContent();
        }
      }
    };
    const dialog = new Dialog({
      title: "Indicators",
      host: ctx.host,
      closeOnInteractOutside: true,
      content: (body) => {
        bodyRef = body;
        // Use the exact same solid black for the title shell and every layer of the picker.
        palette = getPalette();
        styles = style(palette);
        const dialogBg = palette.background;
        let shell = body;
        for (let level = 0; shell && level < 8; level += 1, shell = shell.parentElement) {
          shell.style.setProperty("background-color", dialogBg, "important");
          shell.style.setProperty("background-image", "none", "important");
          shell.style.setProperty("color", palette.foreground, "important");
        }
        body.style.color = palette.foreground;
        // Keep scrolling inside the indicator list only, not on the dialog shell at the far right.
        body.style.overflow = "hidden";
        if (body.parentElement) body.parentElement.style.overflow = "hidden";
        const doc = body.ownerDocument;
        const root = doc.createElement("div");
        root.style.cssText = styles.root + `box-sizing:border-box;width:100%;background:${palette.background} !important;`;
        const searchWrap = doc.createElement("div");
        searchWrap.style.cssText = `padding:14px 0 0;background:${palette.background} !important;`;
        searchInput = doc.createElement("input");
        searchInput.type = "search";
        searchInput.placeholder = "⌕  Search...";
        searchInput.setAttribute("aria-label", "Search indicators and scripts");
        searchInput.style.cssText = styles.search;
        searchInput.value = searchQuery;
        searchInput.addEventListener("input", () => { searchQuery = searchInput.value; renderContent(); });
        searchWrap.appendChild(searchInput);
        tabsNode = doc.createElement("div");
        tabsNode.style.cssText = styles.tabs + `background:${palette.background} !important;`;
        contentNode = doc.createElement("div");
        contentNode.style.cssText = `height:min(64vh,650px);min-height:220px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:0 0 12px;box-sizing:border-box;background:${palette.background} !important;`;
        root.append(searchWrap, tabsNode, contentNode);
        body.replaceChildren(root);
        renderTabs();
        renderContent();
        void load();
      },
    });
    dialogs.set(ctx.host, dialog);
    const unsubscribe = subscribePineLibraryOwner(() => {
      privateRequest++;
      personalScripts = [];
      searchQuery = "";
      if (searchInput) searchInput.value = "";
      if (bodyRef) void load();
    });
    return () => { disposed = true; unsubscribe(); dialogs.delete(ctx.host); dialog.destroy(); };
  },
});

registerWidgetAction({
  id: "indicators",
  target: "topbar",
  label: "Indicators",
  icon: "indicators",
  run: (ctx) => dialogs.get(ctx.host)?.show(),
});
