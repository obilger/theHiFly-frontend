import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Watchlist } from "./Watchlist";

jest.mock("./WatchlistSwitcher", () => ({ WatchlistSwitcher: () => null }));
jest.mock("./MarketStatusBadge", () => ({ MarketStatusBadge: () => null }));
jest.mock("@/lib/nativeBridge", () => ({
  isNativeMobileApp: () => false,
  triggerNativeHaptic: () => {},
}));
jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));
jest.mock("@/components/ui/context-menu", () => ({
  ContextMenu: ({ children }) => children,
  ContextMenuTrigger: ({ children }) => children,
  ContextMenuContent: () => null,
  ContextMenuItem: () => null,
  ContextMenuSeparator: () => null,
  ContextMenuSub: () => null,
  ContextMenuSubContent: () => null,
  ContextMenuSubTrigger: () => null,
}));
global.IS_REACT_ACT_ENVIRONMENT = true;

describe("Watchlist section headers", () => {
  const section = { title: "Technology", symbols: ["AAA", "BBB"] };
  const list = { id: "favorites", name: "Favorites", color: "#2962ff", sections: [section] };

  test.each([false, true])("shows the title without a count and still toggles rows (mobile=%s)", (isMobile) => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    function find(id) { return container.querySelector('[data-testid="' + id + '"]'); }
    const rename = jest.fn();
    try {
      act(() => root.render(<Watchlist
        sections={[section]}
        active="AAA"
        onRenameSection={rename}
        lists={{ active: list, lists: [list], onSelect: jest.fn() }}
        onAdd={jest.fn()}
        isMobile={isMobile}
        desktopWeb={!isMobile}
        hideSwitcher
      />));
      const toggle = find("watchlist-section-toggle-Technology");
      expect(toggle.textContent).toBe("Technology");
      expect(find("watchlist-row-AAA")).not.toBeNull();
      expect(find("watchlist-row-BBB")).not.toBeNull();
      if (isMobile) {
        expect(find("watchlist-row-AAA").hasAttribute("aria-current")).toBe(false);
        act(() => toggle.querySelector("span").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
        expect(rename).not.toHaveBeenCalled();
      } else {
        expect(find("watchlist-row-AAA").getAttribute("aria-current")).toBe("true");
        expect(find("watchlist-row-BBB").hasAttribute("aria-current")).toBe(false);
        const openDialog = () => act(() => toggle.querySelector("span").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
        openDialog();
        const dialog = document.querySelector("[role=dialog]");
        expect(dialog.textContent).toContain("watchlist.renameSection");
        expect(dialog.querySelector("[data-testid^=list-color-]")).toBeNull();
        expect(dialog.querySelector("input").value).toBe("Technology");
        expect(dialog.querySelector("[data-testid=list-name-submit]").disabled).toBe(true);
        act(() => dialog.querySelector("[data-testid=list-name-cancel]").click());
        expect(rename).not.toHaveBeenCalled();
        openDialog();
        const input = document.querySelector("[role=dialog] input");
        act(() => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, " Tech ");
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
        act(() => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
        expect(rename).toHaveBeenCalledWith("Technology", "Tech");
        expect(document.querySelector("[role=dialog]")).toBeNull();
      }
      act(() => toggle.click());
      expect(find("watchlist-row-AAA")).toBeNull();
      expect(find("watchlist-row-BBB")).toBeNull();
      act(() => toggle.click());
      expect(find("watchlist-row-AAA")).not.toBeNull();
      expect(find("watchlist-row-BBB")).not.toBeNull();
      expect(find("watchlist-delete-section-Technology")).not.toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
