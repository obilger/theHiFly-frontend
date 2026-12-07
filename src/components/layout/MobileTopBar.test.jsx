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

  it("opens the profile from the chart tab", () => {
    const onOpenProfile = jest.fn();
    act(() => {
      root.render(
        <LanguageProvider>
          <MobileTopBar activeTab="chart" onOpenProfile={onOpenProfile} />
        </LanguageProvider>
      );
    });

    const profileButton = container.querySelector('[data-testid="mobile-profile-button"]');
    expect(profileButton).not.toBeNull();
    expect(profileButton.getAttribute("aria-label")).toBe(translations.en.auth.profile);

    act(() => {
      profileButton.click();
    });
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it("shows the authenticated user's initial instead of the profile icon", () => {
    act(() => {
      root.render(
        <LanguageProvider>
          <MobileTopBar
            symbol="BTC-USD"
            theme="dark"
            user={{ name: "Olivier", email: "olivier@example.com" }}
            onOpenSearch={jest.fn()}
            onToggleTheme={jest.fn()}
            onOpenProfile={jest.fn()}
          />
        </LanguageProvider>
      );
    });

    expect(container.querySelector('[data-testid="mobile-profile-initial"]')?.textContent).toBe("O");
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
