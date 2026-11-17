global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import MarketingPage from "./MarketingPage";
import { LanguageProvider } from "@/i18n/LanguageContext";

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
  }),
  { virtual: true }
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

    // Open source section
    expect(content).toContain("100% Open Source Frontend");
    expect(content).toContain("View on GitHub");

    // iOS mobile app section
    expect(content).toContain("iOS Mobile App");
    expect(content).toContain("Coming Soon");
    expect(content).toContain("App Store · Coming Soon");
  });
});
