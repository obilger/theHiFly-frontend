import { useEffect, useRef } from "react";
import { CalloutBubble, Tooltip } from "@luxalgo/vela/ui";
import { useTranslation } from "@/i18n/LanguageContext";
import { isNativeMobileApp } from "@/lib/nativeBridge";
import { getMarketStatusBadge } from "./marketStatusBadgeModel";

let sharedTooltipHost = null;
let sharedTooltipUsers = 0;
let sharedTooltipThemeObserver = null;

function acquireTooltipHost() {
  if (!sharedTooltipHost) {
    sharedTooltipHost = document.createElement("div");
    sharedTooltipHost.className = "vela-ui-layer";
    Object.assign(sharedTooltipHost.style, {
      position: "fixed",
      inset: "0",
      pointerEvents: "none",
      zIndex: "var(--vela-z-tooltip, 10000)",
    });

    const syncThemeTokens = () => {
      // App theme variables are HSL components, not complete CSS colors.
      // Set useful defaults even when the chart's Vela host is not mounted yet.
      sharedTooltipHost.style.setProperty("--vela-bg", "hsl(var(--popover, 222 20% 15%))");
      sharedTooltipHost.style.setProperty("--vela-fg", "hsl(var(--popover-foreground, 218 15% 85%))");
      sharedTooltipHost.style.setProperty("--vela-border-soft", "hsl(var(--border, 222 15% 20%))");
      sharedTooltipHost.style.setProperty("--vela-radius-md", "6px");
      sharedTooltipHost.style.setProperty("--vela-shadow", "0 4px 12px rgba(0, 0, 0, 0.25)");
      sharedTooltipHost.style.setProperty("--vela-font-size-md", "12px");
      sharedTooltipHost.style.setProperty("--vela-space-1", "4px");
      sharedTooltipHost.style.setProperty("--vela-space-2", "8px");
      sharedTooltipHost.style.setProperty("--vela-z-tooltip", "10000");
      const themeRoot = document.querySelector(".vela-ui");
      if (themeRoot) {
        const styles = window.getComputedStyle(themeRoot);
        for (let i = 0; i < styles.length; i += 1) {
          const property = styles[i];
          if (property.startsWith("--vela-")) {
            sharedTooltipHost.style.setProperty(property, styles.getPropertyValue(property));
          }
        }
      }
    };

    document.body.appendChild(sharedTooltipHost);
    syncThemeTokens();
    const themeRoot = document.querySelector(".vela-ui");
    if (themeRoot && typeof MutationObserver !== "undefined") {
      sharedTooltipThemeObserver = new MutationObserver(syncThemeTokens);
      sharedTooltipThemeObserver.observe(themeRoot, { attributes: true, attributeFilter: ["style"] });
    }
  }

  sharedTooltipUsers += 1;
  let released = false;
  return {
    host: sharedTooltipHost,
    release: () => {
      if (released) return;
      released = true;
      sharedTooltipUsers -= 1;
      if (sharedTooltipUsers === 0) {
        sharedTooltipThemeObserver?.disconnect();
        sharedTooltipThemeObserver = null;
        sharedTooltipHost?.remove();
        sharedTooltipHost = null;
      }
    },
  };
}

/**
 * The market badge uses Vela's own status glyphs, circular tint and tooltip.
 * The existing Watchlist status colors and shapes remain authoritative.
 */
export function MarketStatusBadge({ quote, symbol, isMobile = false }) {
  const mountRef = useRef(null);
  const { t } = useTranslation();
  const { icon, color, labelKey } = getMarketStatusBadge(quote);
  const label = t(labelKey);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const bubble = new CalloutBubble({
      icon,
      background: `color-mix(in srgb, ${color} 20%, transparent)`,
      color,
      label,
      size: 16,
    });
    bubble.el.setAttribute("role", "img");
    bubble.el.setAttribute("aria-label", label);
    bubble.el.dataset.testid = `watchlist-market-status-${symbol}`;
    mount.replaceChildren(bubble.el);

    // A tooltip is useful with a desktop pointer, but not in the native mobile app
    // or the compact mobile Watchlist layout.
    const tooltipHost = !isMobile && !isNativeMobileApp() ? acquireTooltipHost() : null;
    const tooltip = tooltipHost
      ? new Tooltip(bubble.el, { content: label, placement: "bottom", openDelay: 350, host: tooltipHost.host })
      : null;

    return () => {
      tooltip?.destroy();
      tooltipHost?.release();
      bubble.destroy();
    };
  }, [icon, color, label, isMobile, symbol]);

  return <span ref={mountRef} className="inline-flex shrink-0 items-center" />;
}
