global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import LegalPage from "./LegalPage";
import PrivacyPage from "./PrivacyPage";
import SupportPage from "./SupportPage";
import TermsPage from "./TermsPage";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { translations } from "@/i18n/translations";

jest.mock("@/components/public/SecureEmailContact", () => () => null);

jest.mock("react-router-dom", () => ({
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
  useLocation: () => ({ pathname: "/", search: "" }),
  useSearchParams: () => [new URLSearchParams(""), jest.fn()],
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    config: { signup_enabled: true },
  }),
}));

jest.mock("@/components/auth/AuthDialog", () => ({
  AuthDialog: () => null,
}));

describe("Legal & Privacy & Support Pages", () => {
  let container;
  let root;

  beforeEach(() => {
    localStorage.removeItem("app-language");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    localStorage.removeItem("app-language");
  });

  test("renders LegalPage with editor and host info", async () => {
    await act(async () => {
      root.render(
        <LanguageProvider>
          <LegalPage />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain("Olivier Bilger");
    expect(container.textContent).toContain("422 117 168");
    expect(container.textContent).toContain("Cloudflare");
  });

  test("renders PrivacyPage with data controller and user rights", async () => {
    await act(async () => {
      root.render(
        <LanguageProvider>
          <PrivacyPage />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain("Olivier Bilger");
  });

  test("links to Apple's official standard EULA from the Terms page", async () => {
    await act(async () => {
      root.render(<LanguageProvider><TermsPage /></LanguageProvider>);
    });
    const section = container.querySelector('section[aria-labelledby="apple-license"]');
    expect(section.querySelector("h3").textContent.trim()).toBe("2.1. iOS app license");
    expect(section.querySelector("p").textContent).toContain("It does not apply to theHiFly website.");
    const link = section.querySelector("a");
    expect(link.getAttribute("href")).toBe("https://www.apple.com/legal/internet-services/itunes/dev/stdeula/");
    expect(link.textContent.trim()).toBe("Apple’s Standard End User License Agreement (EULA)");
    expect(link.rel).toBe("noopener noreferrer");
  });

  test.each(["en", "fr", "de", "es", "it"])("renders current privacy and terms statements in %s", async (lang) => {
    localStorage.setItem("app-language", lang);
    const landing = translations[lang].landing;
    await act(async () => {
      root.render(<LanguageProvider><PrivacyPage /><TermsPage /></LanguageProvider>);
    });
    expect(document.documentElement.lang).toBe(lang);
    for (const key of ["privacySec1AccountDesc", "privacySec2Desc", "privacyRetentionDesc", "privacyRightsDesc", "termsSec1Notice2"]) {
      expect(container.textContent).toContain(landing[key]);
    }
  });

  test("renders SupportPage with GDPR information notice under the form", async () => {
    await act(async () => {
      root.render(
        <LanguageProvider>
          <SupportPage />
        </LanguageProvider>
      );
    });

    expect(container.textContent).toContain("The information collected is used solely to process and respond to your request.");
  });
});
