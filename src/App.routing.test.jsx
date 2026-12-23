import React, { act } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { translations } from "@/i18n/translations";
import App from "./App";

jest.mock("axios");
jest.mock("sonner", () => ({
  Toaster: () => null,
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/pages/ChartPage", () => ({
  __esModule: true,
  default: () => <div data-testid="chart-route" />,
}));
jest.mock("@/hooks/useAuth", () => ({
  ...jest.requireActual("@/hooks/useAuth"),
  AuthProvider: ({ children }) => children,
  useAuth: () => mockAuth,
}));

let mockAuth;
const oauthStateKey = "thehifly_google_oauth_state";

beforeAll(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
});

describe("browser routing", () => {
  let container;
  let root;

  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth = {
      user: null,
      bypassToken: null,
      config: { signup_enabled: true },
      handleGoogleAuthCode: jest.fn().mockResolvedValue({ name: "Test User" }),
      setUser: jest.fn(),
      refreshConfig: jest.fn(),
    };
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  async function renderAt(path) {
    window.history.replaceState(null, "", path);
    await act(async () => root.render(<App />));
  }

  function expectChartAt(path) {
    expect(container.querySelector('[data-testid="chart-route"]')).not.toBeNull();
    expect(window.location.pathname + window.location.search).toBe(path);
  }

  test("keeps the language when the public site links a guest to the chart", async () => {
    await renderAt("/?lang=fr");
    const chart = container.querySelector('a[href="/chart/?lang=fr"]');
    expect(chart).not.toBeNull();
    expect(localStorage.getItem("app-language")).toBe("fr");

    // Chart links intentionally open a new tab; open that URL in the test window.
    const target = chart.getAttribute("href");
    await act(async () => {
      window.history.pushState(null, "", target);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expectChartAt("/chart/?lang=fr");
  });

  test("replaces a validated Google OAuth callback with the stored chart path", async () => {
    localStorage.setItem(oauthStateKey, JSON.stringify({
      state: "test-state",
      codeVerifier: "test-verifier",
      createdAt: Date.now(),
      returnPath: "/chart?lang=de",
    }));

    await renderAt("/auth/callback?code=test-code&state=test-state");

    expect(mockAuth.handleGoogleAuthCode).toHaveBeenCalledWith(
      "test-code", window.location.origin + "/auth/callback", "test-verifier",
    );
    expect(localStorage.getItem(oauthStateKey)).toBeNull();
    expectChartAt("/chart?lang=de");
  });

  test("preserves the pending Google OAuth transaction when a callback has a different state", async () => {
    const pending = JSON.stringify({
      state: "expected-state",
      codeVerifier: "test-verifier",
      createdAt: Date.now(),
      returnPath: "/chart?lang=de",
    });
    localStorage.setItem(oauthStateKey, pending);

    await renderAt("/auth/callback?code=test-code&state=other-state");

    expect(mockAuth.handleGoogleAuthCode).not.toHaveBeenCalled();
    expect(mockAuth.setUser).not.toHaveBeenCalled();
    expect(localStorage.getItem(oauthStateKey)).toBe(pending);
    expectChartAt("/chart");
  });

  test("replaces the email verification URL with the verification result", async () => {
    axios.get.mockResolvedValueOnce({ data: { status: "ok" } });

    await renderAt("/auth/verify?token=test-verification");

    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining("/api/auth/verify-email?token=test-verification"),
      expect.any(Object),
    );
    expectChartAt("/chart?verified=1");
  });

  test("renders maintenance for a guest and restores the route for an admin", async () => {
    mockAuth.config.maintenance_enabled = true;
    await renderAt("/chart?lang=fr");
    expect(container.textContent).toContain(translations.fr.maintenance.title);
    expect(container.querySelector('[data-testid="chart-route"]')).toBeNull();

    mockAuth.user = { is_admin: true };
    await act(async () => root.render(<App />));
    expectChartAt("/chart?lang=fr");
  });
});
