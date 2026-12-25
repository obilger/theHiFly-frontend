import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { CalloutBubble, Tooltip } from "@luxalgo/vela/ui";
import { LanguageProvider, useTranslation } from "@/i18n/LanguageContext";
import { MarketStatusBadge } from "./MarketStatusBadge";

jest.mock("@luxalgo/vela/ui", () => ({
  CalloutBubble: jest.fn(),
  Tooltip: jest.fn(),
}), { virtual: true });
jest.mock("@/lib/nativeBridge", () => ({ isNativeMobileApp: () => false }));

function Demo({ quote, mobile }) {
  const { setLang } = useTranslation();
  return <>
    <button onClick={() => setLang("de")}>German</button>
    <MarketStatusBadge symbol="MC.PA" quote={quote} isMobile={mobile} />
  </>;
}

test("localized Vela tooltip and accessible name update on language and status changes; mobile has no hover tooltip", () => {
  const previous = global.IS_REACT_ACT_ENVIRONMENT;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.setItem("app-language", "fr");
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const badge = () => host.querySelector('[data-testid="watchlist-market-status-MC.PA"]');
  const render = (marketState, mobile = false) => act(() => root.render(
    <LanguageProvider><Demo quote={{ price: 100, marketState }} mobile={mobile} /></LanguageProvider>
  ));
  try {
    CalloutBubble.mockImplementation(({ label }) => {
      const el = document.createElement("span");
      el.setAttribute("aria-label", label);
      return { el, destroy: jest.fn(() => el.remove()) };
    });
    Tooltip.mockImplementation(() => ({ destroy: jest.fn() }));
    render("REGULAR");
    expect(badge().getAttribute("aria-label")).toMatch(/^Marché ouvert/);
    expect(Tooltip.mock.calls.at(-1)[1].content).toBe(badge().getAttribute("aria-label"));
    const shared = document.querySelector(".vela-ui-layer");
    expect(shared.style.getPropertyValue("--vela-bg")).toContain("hsl(var(--popover");
    expect(Tooltip.mock.calls.at(-1)[1].openDelay).toBe(350);
    const first = Tooltip.mock.results.at(-1).value;
    act(() => host.querySelector("button").click());
    expect(first.destroy).toHaveBeenCalledTimes(1);
    expect(badge().getAttribute("aria-label")).toMatch(/^Markt geöffnet/);
    expect(Tooltip.mock.calls.at(-1)[1].content).toBe(badge().getAttribute("aria-label"));
    render("CLOSED");
    expect(badge().getAttribute("aria-label")).toMatch(/^Markt geschlossen/);
    const count = Tooltip.mock.calls.length;
    render("UNKNOWN", true);
    expect(badge().getAttribute("aria-label")).toMatch(/^Marktstatus nicht verfügbar/);
    expect(Tooltip).toHaveBeenCalledTimes(count);
    expect(document.querySelector(".vela-ui-layer")).toBeNull();
  } finally {
    act(() => root.unmount());
    host.remove();
    localStorage.removeItem("app-language");
    global.IS_REACT_ACT_ENVIRONMENT = previous;
  }
});
