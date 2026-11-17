import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MobileTopBar } from "./MobileTopBar";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { translations } from "@/i18n/translations";

jest.mock("@/components/auth/AccountMenu", () => ({
  AccountMenu: () => <div data-testid="mock-account-menu" />,
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

describe("MobileTopBar", () => {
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
  });

  it("renders chart settings button when onOpenChartSettings is provided", () => {
    const handleOpenSettings = jest.fn();
    act(() => {
      root.render(
        <LanguageProvider>
          <MobileTopBar
            symbol="BTC-USD"
            theme="dark"
            onOpenSearch={jest.fn()}
            onToggleTheme={jest.fn()}
            onOpenChartSettings={handleOpenSettings}
          />
        </LanguageProvider>
      );
    });

    const settingsBtn = container.querySelector('[data-testid="mobile-chart-settings-button"]');
    expect(settingsBtn).not.toBeNull();
    expect(settingsBtn.getAttribute("title")).toBe("Chart settings");

    act(() => {
      settingsBtn.click();
    });
    expect(handleOpenSettings).toHaveBeenCalledTimes(1);
  });

  it("has translations for chartSettings in all supported languages", () => {
    const languages = ["en", "fr", "de", "es", "it"];
    for (const lang of languages) {
      expect(translations[lang]?.settings?.chartSettings).toBeDefined();
      expect(typeof translations[lang].settings.chartSettings).toBe("string");
      expect(translations[lang].settings.chartSettings.length).toBeGreaterThan(0);
    }
  });
});
