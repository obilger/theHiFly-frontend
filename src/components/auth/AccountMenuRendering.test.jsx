global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountMenu } from "./AccountMenu";
import { MobileAccountContent, MobileAccountSheet } from "../layout/MobileAccountSheet";
import pkg from "../../../package.json";
import { LanguageProvider } from "@/i18n/LanguageContext";

const mockForgot = jest.fn();
let mockProvider = "email";

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    forgotPassword: mockForgot,
    user: { user_id: "fixture", provider: mockProvider, email: "test@example.com", name: "Test User", alias: "tester" },
    logout: jest.fn(),
    updateProfile: jest.fn(),
  }),
  formatApiError: (err) => err,
}));

// Mock DropdownMenu to render content directly in test
jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }) => <div data-testid="dropdown-menu-mock">{children}</div>,
  DropdownMenuTrigger: ({ children }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }) => <div data-testid="dropdown-content-mock">{children}</div>,
  DropdownMenuItem: ({ children, asChild, ...props }) => asChild ? children : <div {...props}>{children}</div>,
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
    mockProvider = "email";
    mockForgot.mockReset();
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
    delete window.IS_THEHIFLY_NATIVE_APP;
    delete window.ReactNativeWebView;
    localStorage.removeItem("app-language");
  });

  test("profile actions share the display mode highlight and have icons", async () => {
    await act(async () => root.render(<AccountMenu subStatus={{ status: "active", billing_provider: "revenuecat" }} />));
    const badge = container.querySelector("[data-testid=user-status-pro]");
    expect(badge).not.toBeNull();
    expect(badge.querySelector("[data-testid=manage-subscription]")).toBeNull();
    expect(badge.querySelector("[data-testid=change-password]")).toBeNull();
    for (const id of ["account-theme-toggle", "change-password", "manage-subscription"]) {
      const row = container.querySelector("[data-testid=" + id + "]");
      expect(row.classList.contains("hover:bg-muted")).toBe(true);
      expect(row.classList.contains("focus:bg-muted")).toBe(true);
      expect(row.className).not.toMatch(/underline|ring-2/);
      expect(row.querySelector("svg")).not.toBeNull();
    }
  });

  test("requires confirmation, supports retry and uses only the signed-in email", async () => {
    mockForgot.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce({});
    await act(async () => root.render(<AccountMenu />));
    const find = (id) => container.querySelector("[data-testid=" + id + "]");
    act(() => find("change-password").click());
    expect(mockForgot).not.toHaveBeenCalled();
    act(() => find("change-password-cancel").click());
    expect(find("change-password-send")).toBeNull();
    act(() => find("change-password").click());
    await act(async () => find("change-password-send").click());
    expect(find("change-password-error")).not.toBeNull();
    await act(async () => find("change-password-send").click());
    expect(mockForgot).toHaveBeenLastCalledWith("test@example.com");
    expect(find("change-password-status")).not.toBeNull();
    expect(find("change-password-send")).toBeNull();
  });

  test.each([["google", false], ["email", true], ["email", false]])("profile availability for %s native=%s", async (provider, native) => {
    mockProvider = provider;
    window.IS_THEHIFLY_NATIVE_APP = native;
    await act(async () => root.render(<><AccountMenu /><MobileAccountContent /></>));
    expect(container.querySelectorAll("[data-testid=change-password]")).toHaveLength(provider === "email" && !native ? 2 : 0);
  });

  test("AccountMenu displays the web version and language options without flag icons", async () => {
    await act(async () => {
      root.render(<AccountMenu />);
    });

    const versionEl = container.querySelector('[data-testid="frontend-version"]');
    expect(versionEl).not.toBeNull();
    expect(versionEl.textContent.trim()).toBe(pkg.version);
    expect(container.textContent).toContain("Web version");
    expect(container.textContent).not.toContain("App version");
    expect(container.querySelector('[data-testid="native-build-version"]')).toBeNull();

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

  test("MobileAccountContent displays the web version and language options without flag icons", async () => {
    await act(async () => {
      root.render(<MobileAccountContent />);
    });

    const versionEl = container.querySelector('[data-testid="mobile-frontend-version"]');
    expect(versionEl).not.toBeNull();
    expect(versionEl.textContent.trim()).toBe(pkg.version);
    expect(container.textContent).toContain("Web version");
    expect(container.textContent).not.toContain("App version");
    expect(container.querySelector('[data-testid="native-build-version"]')).toBeNull();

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

  test("MobileAccountSheet displays the web version at bottom", async () => {
    await act(async () => {
      root.render(<MobileAccountSheet open={true} onOpenChange={() => {}} />);
    });

    const versionEl = container.querySelector('[data-testid="mobile-sheet-frontend-version"]');
    expect(versionEl).not.toBeNull();
    expect(versionEl.textContent.trim()).toBe(pkg.version);
    expect(container.textContent).toContain("Web version");
    expect(container.textContent).not.toContain("App version");
    expect(container.querySelector('[data-testid="native-build-version"]')).toBeNull();
  });

  test.each([
    ["iOS", "1.1.2", "3", MobileAccountContent],
    ["Android", "2.0.4", "125", MobileAccountSheet],
  ])("labels the installed %s version and build separately from the web version", async (_platform, appVersion, buildVersion, Account) => {
    window.IS_THEHIFLY_NATIVE_APP = true;
    const postMessage = jest.fn((raw) => {
      const { actionId } = JSON.parse(raw);
      window.__THEHIFLY_NATIVE_BRIDGE_CALLBACK({
        type: "NATIVE_APP_INFO_RESULT", actionId, success: true, appVersion, buildVersion,
      });
    });
    window.ReactNativeWebView = { postMessage };

    await act(async () => {
      root.render(<Account open={true} onOpenChange={() => {}} />);
    });

    expect(JSON.parse(postMessage.mock.calls[0][0]).type).toBe("GET_NATIVE_APP_INFO");
    expect(container.textContent).toContain("App version");
    expect(container.querySelector('[data-testid="native-app-version"]').textContent).toBe(appVersion);
    expect(container.textContent).toContain("Build");
    expect(container.querySelector('[data-testid="native-build-version"]').textContent).toBe(buildVersion);
    expect(container.textContent).toContain("Web version");
    expect(container.textContent).toContain(pkg.version);
  });

  test("an old native wrapper never uses the web version for unavailable native values", async () => {
    window.IS_THEHIFLY_NATIVE_APP = true;
    window.ReactNativeWebView = { postMessage: jest.fn() };
    jest.useFakeTimers();
    try {
      await act(async () => { root.render(<MobileAccountContent />); });
      await act(async () => { jest.advanceTimersByTime(2000); });
      expect(container.querySelector('[data-testid="native-app-version"]').textContent).toBe("Unavailable");
      expect(container.querySelector('[data-testid="native-build-version"]').textContent).toBe("Unavailable");
      expect(container.querySelector('[data-testid="mobile-frontend-version"]').textContent).toBe(pkg.version);
    } finally {
      jest.useRealTimers();
    }
  });

  test.each([
    ["fr", "Version de l’application", "Numéro de build", "Version web", "Indisponible"],
    ["de", "App-Version", "Buildnummer", "Webversion", "Nicht verfügbar"],
    ["es", "Versión de la aplicación", "Número de compilación", "Versión web", "No disponible"],
    ["it", "Versione dell’app", "Numero di build", "Versione web", "Non disponibile"],
  ])("changing the profile language to %s translates the labels and unavailable values", async (locale, appLabel, buildLabel, webLabel, unavailable) => {
    window.IS_THEHIFLY_NATIVE_APP = true;
    window.ReactNativeWebView = {
      postMessage(raw) {
        const { actionId } = JSON.parse(raw);
        window.__THEHIFLY_NATIVE_BRIDGE_CALLBACK({
          type: "NATIVE_APP_INFO_RESULT", actionId, success: true, appVersion: "1.1.2", buildVersion: null,
        });
      },
    };
    await act(async () => {
      root.render(<LanguageProvider><MobileAccountContent /></LanguageProvider>);
    });
    const langSelect = container.querySelector('[data-testid="mobile-account-language-select"]');
    expect(container.textContent).toContain("Web version");

    await act(async () => {
      langSelect.value = locale;
      langSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.textContent).toContain(appLabel);
    expect(container.textContent).toContain(buildLabel);
    expect(container.textContent).toContain(webLabel);
    expect(container.querySelector('[data-testid="native-app-version"]').textContent).toBe("1.1.2");
    expect(container.querySelector('[data-testid="native-build-version"]').textContent).toBe(unavailable);
    expect(container.querySelector('[data-testid="mobile-frontend-version"]').textContent).toBe(pkg.version);
  });

});
