global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";

const mockSetSearchParams = jest.fn();
let mockSearch = "";

jest.mock("react-router-dom", () => ({
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
  useLocation: () => ({ pathname: "/", search: mockSearch }),
  useSearchParams: () => [new URLSearchParams(mockSearch), mockSetSearchParams],
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    config: { signup_enabled: true },
  }),
}));

jest.mock("@/components/auth/AuthDialog", () => ({
  AuthDialog: ({ open }) => (open ? <div data-testid="auth-dialog-mock">Auth Dialog Open</div> : null),
}));

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    t: (key) => key,
    lang: "en",
    setLang: jest.fn(),
  }),
}));

import PublicLayout from "@/components/public/PublicLayout";

function expectVerificationParamRemoved() {
  expect(mockSetSearchParams).toHaveBeenCalled();
  const [params, options] = mockSetSearchParams.mock.lastCall;
  expect(params).toBeInstanceOf(URLSearchParams);
  expect(params.has("verified")).toBe(false);
  expect(Array.from(params.entries())).toEqual([["lang", "fr"], ["source", "email"]]);
  expect(options).toEqual({ replace: true });
}

describe("PublicLayout ?verified=... handling", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSearch = "";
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

  test("shows success toast, opens AuthDialog, and resets params when verified=1 is present in URL", async () => {
    mockSearch = "?verified=1&lang=fr&source=email";
    await act(async () => {
      root.render(
        <PublicLayout>
          <div>Main Content</div>
        </PublicLayout>
      );
    });

    expect(toast.success).toHaveBeenCalledWith("auth.emailConfirmedCanLogin");
    const authDialog = container.querySelector('[data-testid="auth-dialog-mock"]');
    expect(authDialog).not.toBeNull();
    expectVerificationParamRemoved();
  });

  test("shows error toast when verified=expired is present in URL", async () => {
    mockSearch = "?verified=expired&lang=fr&source=email";
    await act(async () => {
      root.render(
        <PublicLayout>
          <div>Main Content</div>
        </PublicLayout>
      );
    });

    expect(toast.error).toHaveBeenCalledWith("chart.linkExpired");
    expect(container.querySelector('[data-testid="auth-dialog-mock"]')).toBeNull();
    expectVerificationParamRemoved();
  });

  test("shows error toast when verified=invalid is present in URL", async () => {
    mockSearch = "?verified=invalid&lang=fr&source=email";
    await act(async () => {
      root.render(
        <PublicLayout>
          <div>Main Content</div>
        </PublicLayout>
      );
    });

    expect(toast.error).toHaveBeenCalledWith("chart.linkInvalid");
    expect(container.querySelector('[data-testid="auth-dialog-mock"]')).toBeNull();
    expectVerificationParamRemoved();
  });

  test("renders footer with legal notices and privacy links", async () => {
    await act(async () => {
      root.render(
        <PublicLayout>
          <div>Main Content</div>
        </PublicLayout>
      );
    });

    const legalLink = container.querySelector('footer a[href="/legal/"]');
    expect(legalLink).not.toBeNull();
    const privacyLink = container.querySelector('footer a[href="/privacy/"]');
    expect(privacyLink).not.toBeNull();
  });

  test("renders language selector without flag emojis or globe icon", async () => {
    await act(async () => {
      root.render(
        <PublicLayout>
          <div>Main Content</div>
        </PublicLayout>
      );
    });

    const langBtn = container.querySelector('[data-testid="public-language-selector"]');
    expect(langBtn).not.toBeNull();
    expect(langBtn.textContent).toBe("EN");
    expect(langBtn.querySelector("svg")).toBeNull();
  });
});
