import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { searchSymbols } from "@/lib/api";
import { isNativeMobileApp } from "@/lib/nativeBridge";
import { SymbolSearch } from "./SymbolSearch";

jest.mock("@/lib/api", () => ({ searchSymbols: jest.fn() }));
jest.mock("@/lib/nativeBridge", () => ({ isNativeMobileApp: jest.fn() }));
jest.mock("@/i18n/LanguageContext", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }) => open ? children : null,
  DialogContent: ({ children }) => children,
  DialogTitle: ({ children }) => children,
  DialogClose: () => null,
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

const results = [
  { symbol: "AAA", type: "equity", exchange: "TEST", name: "First company" },
  { symbol: "BBB", type: "equity", exchange: "TEST", name: "Second company" },
  { symbol: "CCC", type: "forex", exchange: "TEST", name: "Currency pair" },
];

describe("web symbol search audit", () => {
  let container;
  let root;
  const byTest = (id) => container.querySelector(`[data-testid="${id}"]`);
  const press = (element, key) => act(() => element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
  const fill = (value) => act(() => {
    const input = byTest("symbol-search-input");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const flush = async () => { await act(async () => { jest.advanceTimersByTime(150); await Promise.resolve(); }); };
  const render = (overrides = {}) => {
    const props = { open: true, onOpenChange: jest.fn(), onSelect: jest.fn(), onAdd: jest.fn(), has: () => false, ...overrides };
    act(() => root.render(<SymbolSearch {...props} />));
    return props;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    isNativeMobileApp.mockReturnValue(false);
    searchSymbols.mockReset().mockResolvedValue(results);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
  });

  test("moves through translated filters and keyboard-focusable chart results without adding", async () => {
    const props = render();
    fill("company");
    await flush();
    const [all, equities] = container.querySelectorAll('[role="tab"]');
    act(() => all.focus());
    press(all, "ArrowRight");
    expect(document.activeElement).toBe(equities);
    expect(equities.getAttribute("aria-selected")).toBe("true");
    expect(byTest("search-result-CCC")).toBeNull();

    const input = byTest("symbol-search-input");
    act(() => input.focus());
    press(input, "ArrowDown");
    const first = byTest("search-result-AAA").querySelector("button");
    const second = byTest("search-result-BBB").querySelector("button");
    expect(document.activeElement).toBe(first);
    press(first, "ArrowDown");
    expect(document.activeElement).toBe(second);
    act(() => second.click());
    expect(props.onSelect).toHaveBeenCalledWith("BBB");
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  test("Enter adds the highlighted row and skips duplicates", async () => {
    const props = render({ addFromResult: true, has: (symbol) => symbol === "AAA" });
    fill("company");
    await flush();
    expect(byTest("search-result-AAA").classList.contains("bg-accent/70")).toBe(false);
    expect(byTest("search-result-BBB").classList.contains("bg-accent/70")).toBe(true);
    expect(byTest("search-result-BBB").querySelector(".underline")).toBeNull();
    press(byTest("symbol-search-input"), "Enter");
    expect(props.onAdd).toHaveBeenCalledWith("BBB", "equity");
    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });

  test("preserves add-from-watchlist, skipping symbols already present", async () => {
    const props = render({ addFromResult: true, has: (symbol) => symbol === "AAA" });
    fill("company");
    await flush();
    const input = byTest("symbol-search-input");
    press(input, "ArrowDown");
    expect(document.activeElement).toBe(byTest("search-result-BBB").querySelector("button"));
    act(() => document.activeElement.click());
    expect(props.onAdd).toHaveBeenCalledWith("BBB", "equity");
    expect(props.onSelect).not.toHaveBeenCalled();
    expect(props.onOpenChange).not.toHaveBeenCalled();
  });

  test("distinguishes a failed request from an empty search and retries the same term", async () => {
    searchSymbols.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce([]);
    render();
    fill("company");
    expect(container.querySelector('[role="status"]').textContent).toBe("frontendAudit.searchLoading");
    await flush();
    expect(container.querySelector('[role="alert"]').textContent).toBe("frontendAudit.searchError");
    expect(byTest("symbol-search-results").textContent).not.toContain("watchlist.noResults");
    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "frontendAudit.retry").click());
    await flush();
    expect(searchSymbols.mock.calls).toEqual([["company"], ["company"]]);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(byTest("symbol-search-results").textContent).toContain("watchlist.noResults");
  });

  test("retains the native WebView result and filter controls", async () => {
    isNativeMobileApp.mockReturnValue(true);
    const props = render({ isMobile: true, addFromResult: true });
    fill("company");
    await flush();
    expect(container.querySelector('[role="tab"]').textContent).toBe("All");
    const row = byTest("search-result-BBB");
    expect(row.querySelectorAll("button")).toHaveLength(1);
    expect(byTest("search-add-BBB")).not.toBeNull();
    expect(row.querySelector(".underline")).toBeNull();
    act(() => row.click());
    expect(props.onSelect).toHaveBeenCalledWith("BBB");
  });
});
