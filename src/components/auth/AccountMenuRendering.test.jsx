global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountMenu } from "./AccountMenu";
import { MobileAccountContent, MobileAccountSheet } from "../layout/MobileAccountSheet";
import pkg from "../../../package.json";

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { email: "test@example.com", name: "Test User", alias: "tester" },
    logout: jest.fn(),
    updateProfile: jest.fn(),
  }),
  formatApiError: (err) => err,
}));

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    t: (key) => key,
    lang: "en",
    setLang: jest.fn(),
  }),
}));

// Mock DropdownMenu to render content directly in test
jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }) => <div data-testid="dropdown-menu-mock">{children}</div>,
  DropdownMenuTrigger: ({ children }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }) => <div data-testid="dropdown-content-mock">{children}</div>,
  DropdownMenuItem: ({ children, ...props }) => <div {...props}>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
}));

// Mock Sheet to render content directly in test
jest.mock("@/components/ui/sheet", () => ({
  Sheet: ({ children }) => <div data-testid="sheet-mock">{children}</div>,
  SheetContent: ({ children }) => <div data-testid="sheet-content-mock">{children}</div>,
  SheetHeader: ({ children }) => <div>{children}</div>,
  SheetTitle: ({ children }) => <div>{children}</div>,
}));

describe("AccountMenu and MobileAccountSheet version and language display", () => {
  let container = null;
  let root = null;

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

  test("AccountMenu displays v{version} and language options without flag icons", async () => {
    await act(async () => {
      root.render(<AccountMenu />);
    });

    const versionEl = container.querySelector('[data-testid="frontend-version"]');
    expect(versionEl).not.toBeNull();
    expect(versionEl.textContent.trim()).toBe(`v${pkg.version}`);

    const langSelect = container.querySelector('[data-testid="account-language-select"]');
    expect(langSelect).not.toBeNull();
    const options = Array.from(langSelect.querySelectorAll("option"));
    expect(options.length).toBe(5);
    // Flags should not be present
    options.forEach((opt) => {
      expect(opt.textContent).not.toMatch(/[\uD83C|\uD83D|\uD83E]/);
    });
    expect(options.map((o) => o.textContent.trim())).toEqual([
      "English",
      "Français",
      "Deutsch",
      "Español",
      "Italiano",
    ]);
  });

  test("MobileAccountContent displays v{version} and language options without flag icons", async () => {
    await act(async () => {
      root.render(<MobileAccountContent />);
    });

    const versionEl = container.querySelector('[data-testid="mobile-frontend-version"]');
    expect(versionEl).not.toBeNull();
    expect(versionEl.textContent.trim()).toBe(`v${pkg.version}`);

    const langSelect = container.querySelector('[data-testid="mobile-account-language-select"]');
    expect(langSelect).not.toBeNull();
    const options = Array.from(langSelect.querySelectorAll("option"));
    expect(options.length).toBe(5);
    options.forEach((opt) => {
      expect(opt.textContent).not.toMatch(/[\uD83C|\uD83D|\uD83E]/);
    });
    expect(options.map((o) => o.textContent.trim())).toEqual([
      "English",
      "Français",
      "Deutsch",
      "Español",
      "Italiano",
    ]);
  });

  test("MobileAccountSheet displays v{version} at bottom", async () => {
    await act(async () => {
      root.render(<MobileAccountSheet open={true} onOpenChange={() => {}} />);
    });

    const versionEl = container.querySelector('[data-testid="mobile-sheet-frontend-version"]');
    expect(versionEl).not.toBeNull();
    expect(versionEl.textContent.trim()).toBe(`v${pkg.version}`);
  });
});
