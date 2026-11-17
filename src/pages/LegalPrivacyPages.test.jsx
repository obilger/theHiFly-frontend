global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import LegalPage from "./LegalPage";
import PrivacyPage from "./PrivacyPage";
import SupportPage from "./SupportPage";
import { LanguageProvider } from "@/i18n/LanguageContext";

jest.mock("react-router-dom", () => ({
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
  useLocation: () => ({ pathname: "/", search: "" }),
  useSearchParams: () => [new URLSearchParams(""), jest.fn()],
}), { virtual: true });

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
