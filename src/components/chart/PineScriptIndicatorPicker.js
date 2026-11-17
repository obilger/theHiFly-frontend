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

const style = {
  root: "min-width:min(480px,calc(100vw - 40px));max-width:640px;color:#e5e5e5;background:#1c1c1c;",
  search: "box-sizing:border-box;width:100%;padding:13px 16px;background:#1c1c1c;border:1px solid #383838;border-radius:9px;color:#eee;font-size:14px;outline:none;",
  tabs: "display:flex;gap:22px;padding:12px 4px 0;border-bottom:1px solid #333;overflow-x:auto;",
  tab: "padding:10px 0 11px;border:0;border-bottom:2px solid transparent;background:transparent;color:#999;font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;",
  activeTab: "padding:10px 0 11px;border:0;border-bottom:2px solid #eee;background:transparent;color:#f5f5f5;font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;",
  section: "padding:14px 4px 5px;color:#858585;font-size:11px;font-weight:600;letter-spacing:.07em;text-transform:uppercase;",
  row: "display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 6px;border:0;border-bottom:1px solid #292929;background:transparent;color:#e5e5e5;text-align:left;font-size:13px;font-weight:500;cursor:pointer;",
  muted: "padding:24px 8px;text-align:center;color:#777;font-size:12px;",
};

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
    let bodyRef;
    let searchInput;
    let tabsNode;
    let contentNode;
    const isPineAllowed = () => {
      if (typeof window !== "undefined" && typeof window.__canUseMobilePine === "boolean") {
        return window.__canUseMobilePine;
      }
      return true;
    };

    const renderTabs = () => {
      if (!tabsNode) return;
      tabsNode.replaceChildren();
      const allowPine = isPineAllowed();
      const availableTabs = [["built-in", "Built-in"]];
      if (allowPine) {
        availableTabs.push(["personal", "My scripts"], ["community", "Community scripts"]);
      }
      if (!allowPine && activeTab !== "built-in") {
        activeTab = "built-in";
      }
      availableTabs.forEach(([id, label]) => {
        const button = bodyRef.ownerDocument.createElement("button");
        button.textContent = label;
        button.style.cssText = activeTab === id ? style.activeTab : style.tab;
        button.addEventListener("click", () => { activeTab = id; renderTabs(); renderContent(); });
        tabsNode.appendChild(button);
      });
    };

    const addRow = (container, item, onSelect, suffix = "") => {
      const button = bodyRef.ownerDocument.createElement("button");
      button.type = "button";
      button.style.cssText = style.row;
      const leftCol = bodyRef.ownerDocument.createElement("div");
      leftCol.style.cssText = "display:flex;flex-direction:column;gap:2px;min-width:0;text-align:left;";
      const title = bodyRef.ownerDocument.createElement("span");
      title.textContent = item.title || item.name || "Untitled";
      title.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      leftCol.appendChild(title);
      if (item.author_name) {
        const author = bodyRef.ownerDocument.createElement("span");
        author.textContent = `par ${item.author_name}`;
        author.style.cssText = "color:#777;font-size:10px;";
        leftCol.appendChild(author);
      }
      const right = bodyRef.ownerDocument.createElement("span");
      right.textContent = suffix;
      right.style.cssText = "color:#777;font-size:11px;white-space:nowrap;";
      button.append(leftCol, right);
      button.addEventListener("mouseenter", () => { button.style.background = "#292929"; });
      button.addEventListener("mouseleave", () => { button.style.background = "transparent"; });
      button.addEventListener("click", onSelect);
      container.appendChild(button);
    };

    const addSection = (container, label, items, emptyText, onSelect, suffix = "") => {
      if (!items.length) return;
      const heading = bodyRef.ownerDocument.createElement("div");
      heading.textContent = label;
      heading.style.cssText = style.section;
      container.appendChild(heading);
      items.forEach((item) => addRow(container, item, () => onSelect(item), suffix));
    };

    const renderContent = () => {
      if (!contentNode || !bodyRef) return;
      contentNode.replaceChildren();
      if (loading) {
        const loadingNode = bodyRef.ownerDocument.createElement("div");
        loadingNode.textContent = "Loading indicators…";
        loadingNode.style.cssText = style.muted;
        contentNode.appendChild(loadingNode);
        return;
      }
      const query = searchQuery.trim();
      const list = activeTab === "built-in" ? nativeIndicators
        : activeTab === "personal" ? personalScripts : communityScripts;
      const filtered = list.filter((item) => matches(item, query));
      if (activeTab === "built-in") {
        const active = activeIndicators.filter((item) => matches(item, query));
        addSection(contentNode, `On chart · ${active.length}`, active, "", (item) => {
          if (item.type) ctx.removeNativeIndicator?.(item.type);
          else if (item.script) ctx.removeIndicator?.(item.id || item.name);
          activeIndicators = activeIndicators.filter((entry) => entry.id !== item.id);
          renderContent();
        }, "×");
        addSection(contentNode, "Built-in", filtered, "", (item) => {
          try {
            ctx.addNativeIndicator(item.type);
            if (!activeIndicators.some((entry) => entry.type === item.type)) activeIndicators.push(item);
            renderContent();
          } catch (error) {
            ctx.toast?.(error?.message || "Unable to add indicator", "error");
          }
        });
      } else {
        if (!isPineAllowed()) {
          const disabledNotice = bodyRef.ownerDocument.createElement("div");
          disabledNotice.textContent = "PineScript scripts are disabled on mobile.";
          disabledNotice.style.cssText = style.muted;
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
              ctx.addIndicator({ name, script: item.code, language: "pine" });
              const active = { id: item.id || `pine-${Date.now()}`, title: name, name, script: item.code, code: item.code, overlay };
              activeIndicators.push(active);
              window.dispatchEvent(new CustomEvent("tradingcharts:pinescript-added", {
                detail: { title: name, code: item.code, overlay },
              }));
              ctx.toast?.(`Added ${name}`, "success");
              renderContent();
            } catch (error) {
              ctx.toast?.(error?.message || "Unable to add PineScript", "error");
            }
          }, "Add");
      }
      if (!contentNode.childElementCount) {
        const empty = bodyRef.ownerDocument.createElement("div");
        empty.textContent = query ? "No matching indicators or scripts." : activeTab === "personal" ? "No scripts saved in your library." : activeTab === "community" ? "No community scripts available." : "No indicators available.";
        empty.style.cssText = style.muted;
        contentNode.appendChild(empty);
      }
    };

    const load = async () => {
      loading = true;
      renderContent();
      try {
        const [natives, personal, community] = await Promise.all([
          ctx.chart.availableNativeIndicators(),
          axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/user/pinescripts`).catch(() => ({ data: { scripts: [] } })),
          axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/user/community-pinescripts`).catch(() => ({ data: { scripts: [] } })),
        ]);
        nativeIndicators = (natives || []).filter((item) => item.supported);
        personalScripts = personal.data?.scripts || [];
        communityScripts = [...COMMUNITY_SCRIPTS, ...(community.data?.scripts || [])];
      } catch (error) {
        ctx.toast?.("Some indicator lists could not be loaded", "error");
      } finally {
        loading = false;
        renderContent();
      }
    };
    const dialog = new Dialog({
      title: "Indicators",
      host: ctx.host,
      closeOnInteractOutside: true,
      content: (body) => {
        bodyRef = body;
        // Use the exact same solid black for the title shell and every layer of the picker.
        const dialogBlack = "#1c1c1c";
        let shell = body;
        for (let level = 0; shell && level < 8; level += 1, shell = shell.parentElement) {
          shell.style.setProperty("background-color", dialogBlack, "important");
          shell.style.setProperty("background-image", "none", "important");
        }
        body.style.color = "#e5e5e5";
        // Keep scrolling inside the indicator list only, not on the dialog shell at the far right.
        body.style.overflow = "hidden";
        if (body.parentElement) body.parentElement.style.overflow = "hidden";
        const doc = body.ownerDocument;
        const root = doc.createElement("div");
        root.style.cssText = style.root + "box-sizing:border-box;width:100%;background:#1c1c1c !important;";
        const searchWrap = doc.createElement("div");
        searchWrap.style.cssText = "padding:14px 0 0;background:#1c1c1c !important;";
        searchInput = doc.createElement("input");
        searchInput.type = "search";
        searchInput.placeholder = "⌕  Search...";
        searchInput.setAttribute("aria-label", "Search indicators and scripts");
        searchInput.style.cssText = style.search;
        searchInput.value = searchQuery;
        searchInput.addEventListener("input", () => { searchQuery = searchInput.value; renderContent(); });
        searchWrap.appendChild(searchInput);
        tabsNode = doc.createElement("div");
        tabsNode.style.cssText = style.tabs + "background:#1c1c1c !important;";
        contentNode = doc.createElement("div");
        contentNode.style.cssText = "height:min(64vh,650px);min-height:220px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;padding:0 0 12px;box-sizing:border-box;background:#1c1c1c !important;";
        root.append(searchWrap, tabsNode, contentNode);
        body.replaceChildren(root);
        renderTabs();
        renderContent();
        void load();
      },
    });
    dialogs.set(ctx.host, dialog);
    return () => { dialogs.delete(ctx.host); dialog.destroy(); };
  },
});

registerWidgetAction({
  id: "indicators",
  target: "topbar",
  label: "Indicators",
  icon: "indicators",
  run: (ctx) => dialogs.get(ctx.host)?.show(),
});
