import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Watchlist } from "./Watchlist";
import { translations } from "@/i18n/translations";

jest.mock("./MarketStatusBadge", () => ({ MarketStatusBadge: () => null }));

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

describe("Desktop web watchlist", () => {
  const apple = { id: "apple", name: "Actions", color: "#2962ff", sections: [{ title: "", symbols: [] }] };
  const crypto = { id: "crypto", name: "Crypto", color: "#16a34a", sections: [{ title: "", symbols: [] }] };
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(options = {}) {
    const onAdd = jest.fn();
    const onSelect = jest.fn();
    act(() => root.render(<Watchlist
      sections={apple.sections}
      lists={{ active: apple, lists: [apple, crypto], onSelect }}
      onAdd={onAdd}
      {...options}
    />));
    return { onAdd, onSelect };
  }

  function find(id) {
    return container.querySelector(`[data-testid="${id}"]`);
  }

  test("explains the search control on empty desktop lists and opens search", () => {
    const { onAdd } = render({ desktopWeb: true });
    const hint = find("watchlist-empty");
    expect(hint.textContent).toBe("watchlist.emptySearchPlus");
    expect(find("watchlist-shortcut-add")).toBeNull();
    expect(find("watchlist-shortcuts").compareDocumentPosition(find("watchlist-menu-button")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const button = find("watchlist-add-button");
    expect(button.getAttribute("aria-label")).toBe("watchlist.addSymbol");
    act(() => button.click());
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(find("watchlist").classList.contains("dark:bg-black")).toBe(false);
    expect(find("watchlist").classList.contains("bg-background")).toBe(true);
  });

  test.each([
    ["named section", [{ title: "Stocks", symbols: ["AAA", "BBB", "CCC"] }, { title: "Crypto", symbols: ["BTC-USD"] }], "BBB", ["Stocks", 2]],
    ["unsectioned symbols", [{ title: "", symbols: ["AAA", "BBB"] }], "AAA", ["", 1]],
    ["last row", [{ title: "Stocks", symbols: ["AAA", "BBB"] }], "BBB", ["Stocks", 2]],
    ["chart symbol not in the active list", [{ title: "Stocks", symbols: ["AAA", "BBB"] }], "OTHER", []],
    ["no selected symbol", [{ title: "Stocks", symbols: ["AAA", "BBB"] }], undefined, []],
  ])("inserts after the visible selected row: %s", (_label, sections, active, expected) => {
    const { onAdd } = render({ desktopWeb: true, sections, active });
    act(() => find("watchlist-add-button").click());
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]).toEqual(expected);
  });

  test("double-click opens addition once from an empty list, including its blank area", () => {
    const { onAdd } = render({ desktopWeb: true });
    const doubleClick = (target) => act(() => target.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, button: 0 })));
    doubleClick(find("watchlist-empty"));
    expect(onAdd.mock.calls).toEqual([[]]);
    doubleClick(find("watchlist-container"));
    expect(onAdd.mock.calls).toEqual([[], []]);
  });

  test("double-clicking a populated list or a section control does not open addition", () => {
    const { onAdd } = render({ desktopWeb: true, sections: [{ title: "Stocks", symbols: ["AAA"] }] });
    act(() => find("watchlist-container").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(onAdd).not.toHaveBeenCalled();
    const emptySections = [{ title: "Stocks", symbols: [] }];
    const state = render({ desktopWeb: true, sections: emptySections });
    act(() => find("watchlist-section-toggle-Stocks").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(state.onAdd).not.toHaveBeenCalled();
  });

  test.each([{ isMobile: true }, { desktopWeb: false, isMobile: false }])("does not change mobile/native addition (%j)", (options) => {
    const { onAdd } = render(options);
    act(() => find("watchlist-container").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(onAdd).not.toHaveBeenCalled();
    const populated = render({ ...options, sections: [{ title: "Stocks", symbols: ["AAA"] }], active: "AAA" });
    act(() => find("watchlist-add-button").click());
    expect(populated.onAdd.mock.calls).toEqual([[]]);
  });

  test("restores bare colored desktop initials at their original size and keeps list switching", () => {
    const { onSelect } = render({ desktopWeb: true });
    const first = find("watchlist-shortcut-apple");
    const other = find("watchlist-shortcut-crypto");
    const expectedColor = document.createElement("span").style;

    expect(first.getAttribute("aria-label")).toBe("Actions");
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(other.getAttribute("aria-pressed")).toBe("false");
    for (const [button, initial, color] of [[first, "A", apple.color], [other, "C", crypto.color]]) {
      expect(button.textContent).toBe(initial);
      expect(button.childElementCount).toBe(0);
      expect(button.classList.contains("text-[13px]")).toBe(true);
      expect(button.classList.contains("w-8")).toBe(true);
      expect(button.classList.contains("h-8")).toBe(true);
      expect(button.style.borderColor).toBe("");
      expectedColor.color = color;
      expect(button.style.color).toBe(expectedColor.color);
    }
    act(() => other.click());
    expect(onSelect).toHaveBeenCalledWith("crypto");
  });

  test("puts the underline only under the current desktop list and moves it on selection", () => {
    function SwitchableLists() {
      const [active, setActive] = React.useState(apple);
      return <Watchlist
        desktopWeb
        sections={active.sections}
        lists={{ active, lists: [apple, crypto], onSelect: (id) => setActive(id === apple.id ? apple : crypto) }}
        onAdd={() => {}}
      />;
    }
    act(() => root.render(<SwitchableLists />));
    const first = find("watchlist-shortcut-apple");
    const other = find("watchlist-shortcut-crypto");
    expect(first.classList.contains("after:bg-foreground")).toBe(true);
    expect(other.classList.contains("after:bg-foreground")).toBe(false);
    act(() => other.click());
    expect(first.getAttribute("aria-pressed")).toBe("false");
    expect(other.getAttribute("aria-pressed")).toBe("true");
    expect(first.classList.contains("after:bg-foreground")).toBe(false);
    expect(other.classList.contains("after:bg-foreground")).toBe(true);
  });

  test.each(["apple", "crypto"])("double-click edits the targeted desktop list (%s)", (id) => {
    const rename = jest.fn();
    function EditableLists() {
      const [active, setActive] = React.useState(apple);
      return <Watchlist desktopWeb sections={active.sections}
        lists={{ active, lists: [apple, crypto],
          onSelect: (next) => setActive(next === apple.id ? apple : crypto),
          onRename: () => rename(active.id),
        }} onAdd={() => {}} />;
    }
    act(() => root.render(<EditableLists />));
    const shortcut = find("watchlist-shortcut-" + id);
    act(() => shortcut.click());
    expect(rename).not.toHaveBeenCalled();
    act(() => shortcut.click());
    act(() => shortcut.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(rename).toHaveBeenCalledTimes(1);
    expect(rename).toHaveBeenCalledWith(id);
  });

  test("double taps do not open the desktop editor on mobile", () => {
    const onRename = jest.fn();
    render({ isMobile: true, lists: { active: apple, lists: [apple], onSelect: jest.fn(), onRename } });
    act(() => find("watchlist-shortcut-apple").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(onRename).not.toHaveBeenCalled();
  });

  test("keeps the existing mobile pill and background", () => {
    render({ isMobile: true });
    expect(find("watchlist-shortcut-add")).not.toBeNull();
    expect(find("watchlist-menu-button").compareDocumentPosition(find("watchlist-shortcuts")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const pill = find("watchlist-shortcut-apple");
    expect(pill.textContent).toBe("Actions");
    expect(pill.classList.contains("after:bg-foreground")).toBe(false);
    const dot = pill.querySelector('[aria-hidden="true"]');
    const expectedColor = document.createElement("span").style;
    expectedColor.backgroundColor = apple.color;
    expect(dot?.style.backgroundColor).toBe(expectedColor.backgroundColor);
    expect(pill.classList.contains("border-0")).toBe(true);
    expect(find("watchlist").classList.contains("dark:bg-black")).toBe(false);
  });

  test("provides the empty-list instruction in all five languages", () => {
    for (const locale of ["en", "fr", "it", "de", "es"]) {
      expect(translations[locale].watchlist.emptySearchPlus).toContain("+");
    }
  });
});

