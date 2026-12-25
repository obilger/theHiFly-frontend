global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import MarketingPage from "./MarketingPage";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { translations } from "@/i18n/translations";

jest.mock(
  "react-router-dom",
  () => ({
    Link: ({ to, children, ...props }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
    useLocation: () => ({ pathname: "/", search: "" }),
    useSearchParams: () => [new URLSearchParams(""), jest.fn()],
  })
);

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    config: { signup_enabled: true },
  }),
}));

jest.mock("@/components/auth/AuthDialog", () => ({
  AuthDialog: () => null,
}));

describe("MarketingPage", () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  it("renders open source card and iOS mobile app card", () => {
    act(() => {
      root.render(
        <LanguageProvider>
          <MarketingPage />
        </LanguageProvider>
      );
    });

    const content = container.textContent;

    expect(content).toContain("Multi-Asset Feeds");
    const feeds = container.querySelector('[data-testid="homepage-feeds"]');
    expect(feeds.textContent).toContain("ETFs");
    expect(feeds.textContent).toContain("commodities");
    expect(content).toContain("Data may be delayed on some exchanges.");
    expect(content).toContain("Unlimited everything? You be the judge: up to 50 workspaces and 50 watchlists per account");
    expect(content).toContain("Built-in indicators: your screen sets the limit");
    expect(content).toContain("Pine Script is not available in the mobile app.");
    expect(content).not.toMatch(/real[ -]time/i);

    // The two primary benefits must be rendered on the actual home route.
    const benefits = container.querySelector('[data-testid="homepage-native-benefits"]');
    expect(benefits).not.toBeNull();
    expect(benefits.querySelector('[data-testid="workspace-template-benefits"] summary').textContent).toContain("9 ready-to-use workspace templates");
    expect(benefits.querySelector('[data-testid="native-indicator-benefits"] summary').textContent).toContain("74 built-in indicators");
    expect(benefits.querySelectorAll('[data-testid="workspace-template-benefits"] li')).toHaveLength(9);
    expect(benefits.querySelectorAll('[data-testid="native-indicator-benefits"] li')).toHaveLength(74);

    // Featured disclosures hide the native marker and end with localized More/Less.
    ["workspace-template-benefits", "native-indicator-benefits"].forEach((id) => {
      const details = benefits.querySelector(`[data-testid="${id}"]`);
      const summary = details.querySelector("summary");
      expect(summary.classList.contains("list-none")).toBe(true);
      const control = summary.lastElementChild;
      expect(control.querySelector(".group-open\\:hidden").textContent).toBe("More");
      expect(control.querySelector(".group-open\\:inline").textContent).toBe("Less");
      expect(control.querySelector("svg")).not.toBeNull();
      expect(details.open).toBe(false);
      act(() => summary.click());
      expect(details.open).toBe(true);
      act(() => summary.click());
      expect(details.open).toBe(false);
    });

    // Each desktop row has an explicit grid and preserves the same order on small screens.
    const expectedRows = [
      ["homepage-charting", "homepage-feeds", "workspace-template-benefits"],
      ["native-indicator-benefits", "homepage-pine"],
      ["homepage-alerts", "homepage-news", "homepage-cloud-sync"],
      ["homepage-open-source", "homepage-mobile"],
    ];
    expectedRows.forEach((ids, index) => {
      const row = container.querySelector(`[data-testid="homepage-feature-row-${index + 1}"]`);
      expect(row).not.toBeNull();
      expect(Array.from(row.children, (child) => child.dataset.testid)).toEqual(ids);
      expect(row.classList.contains(`lg:grid-cols-${ids.length}`)).toBe(true);
      if (index < 2) expect(row.classList.contains("items-stretch")).toBe(true);
    });

    const pine = container.querySelector('[data-testid="homepage-pine"]');
    expect(pine.querySelector("h3").textContent).toBe("Pine Script — Create, discover & import indicators");
    expect(pine.textContent).toContain("other theHiFly users");
    expect(pine.textContent).toContain("theHiFly team");
    expect(pine.textContent).toContain("compatible open-source scripts from GitHub");
    expect(pine.textContent).toContain("pasting their code into the editor");
    expect(pine.querySelectorAll("p")).toHaveLength(2);
    expect(pine.querySelectorAll("p")[1].textContent).toBe("Pine Script is not available in the mobile app.");

    // Open source section
    expect(content).toContain("100% Open Source Frontend");
    expect(content).toContain("View on GitHub");

    expect(container.querySelector('[data-testid="homepage-open-source"]').classList.contains("border-[#2a2e39]")).toBe(true);
    expect(container.querySelector('[data-testid="homepage-mobile"]').classList.contains("border-[#2a2e39]")).toBe(true);

    // iOS mobile app section
    expect(content).toContain("iOS Mobile App");
    expect(content).toContain("Coming Soon");
    expect(content).toContain("App Store · Coming Soon");
  });
  it.each([
    ["en", "commodities", "More", "Less"],
    ["fr", "matières premières", "Voir plus", "Voir moins"],
    ["de", "Rohstoffe", "Mehr", "Weniger"],
    ["es", "materias primas", "Ver más", "Ver menos"],
    ["it", "materie prime", "Mostra altro", "Mostra meno"],
  ])("localizes asset classes and disclosure labels in %s", (locale, commodity, more, less) => {
    const { landing, workspacePresets } = translations[locale];
    expect(landing.feature3Desc).toContain("ETF");
    expect(landing.feature3Desc).toContain(commodity);
    expect(workspacePresets.showMore).toBe(more);
    expect(workspacePresets.showLess).toBe(less);
    expect(landing.feature2MobileNote).toContain("Pine Script");
    expect(landing.feature2Desc).not.toContain(landing.feature2MobileNote);
  });
});
