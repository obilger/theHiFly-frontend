import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { SymbolSearch } from "./SymbolSearch";
import { searchSymbols } from "@/lib/api";

jest.mock("@/lib/api", () => ({ searchSymbols: jest.fn() }));
let mockLang = "en";
jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({ lang: mockLang, t: (key) => key }),
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

describe("SymbolSearch", () => {
  const match = { symbol: "SNDK", name: "Sandisk", exchange: "NASDAQ", type: "Equity" };
  const lookup = (id) => document.querySelector(`[data-testid="${id}"]`);
  let container;
  let root;
  let props;

  beforeEach(() => {
    mockLang = "en";
    jest.useFakeTimers();
    searchSymbols.mockResolvedValue([match]);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    props = { open: true, onOpenChange: jest.fn(), onSelect: jest.fn(), onAdd: jest.fn(), has: jest.fn() };
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  function render(options = {}) {
    act(() => root.render(<SymbolSearch {...props} {...options} />));
  }

  async function search(lang = "en") {
    const input = lookup("symbol-search-input");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "SNDK");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { jest.advanceTimersByTime(150); });
    expect(searchSymbols).toHaveBeenCalledWith(...(lang === "en" ? ["SNDK"] : ["SNDK", lang]));
    return lookup("search-result-SNDK");
  }

  it.each(["symbol", "row", "enter"])("adds a watchlist result once via %s and stays open", async (action) => {
    render({ addFromResult: true });
    const row = await search();
    const input = lookup("symbol-search-input");
    act(() => {
      if (action === "symbol") row.querySelector("span").click();
      if (action === "row") row.click();
      if (action === "enter") input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(props.onAdd).toHaveBeenCalledTimes(1);
    expect(props.onAdd).toHaveBeenCalledWith("SNDK", "Equity");
    expect(props.onSelect).not.toHaveBeenCalled();
    expect(props.onOpenChange).not.toHaveBeenCalled();
    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
  });

  it.each(["fr", "de", "es", "it"])("uses the selected interface language %s for search", async (locale) => {
    mockLang = locale;
    render();
    await search(locale);
  });

  it("does not add an existing symbol from the row or Enter", async () => {
    props.has.mockReturnValue(true);
    render({ addFromResult: true });
    const row = await search();
    const buttons = [...row.querySelectorAll("button")];
    expect(buttons).toHaveLength(1);
    expect(buttons.every((button) => button.disabled)).toBe(true);
    act(() => lookup("symbol-search-input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it.each([{ addFromResult: false }, { isMobile: true, addFromResult: true }])(
    "preserves chart selection outside the desktop watchlist (%j)", async (mode) => {
      render(mode);
      const row = await search();
      act(() => row.querySelector("span").click());
      expect(props.onSelect).toHaveBeenCalledWith("SNDK");
      expect(props.onOpenChange).toHaveBeenCalledWith(false);
      expect(props.onAdd).not.toHaveBeenCalled();
    }
  );

  it("keeps a viewport-based top anchor, without centering based on the content height", async () => {
    render();
    const dialog = lookup("symbol-search-dialog");
    expect(dialog.classList.contains("!top-[min(12vh,96px)]")).toBe(true);
    expect(dialog.classList.contains("!translate-y-0")).toBe(true);
    expect(dialog.classList.contains("!-translate-y-1/2")).toBe(false);
    const classes = dialog.className;
    await search();
    expect(lookup("symbol-search-dialog")).toBe(dialog);
    expect(dialog.className).toBe(classes);
  });
});
