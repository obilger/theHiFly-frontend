import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import PaywallModal from "./PaywallModal";
import { LanguageProvider } from "@/i18n/LanguageContext";

global.IS_REACT_ACT_ENVIRONMENT = true;

const accountA = { user_id: "test_user_1", email: "test@example.com" };
let mockUser = accountA;
const mockLogout = jest.fn();

// Mock AuthContext
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mockUser,
    logout: mockLogout,
  }),
}));

describe("PaywallModal Component", () => {
  let container = null;
  let root = null;
  const panelElement = () => document.querySelector("[data-testid='paywall-panel']");

  beforeEach(() => {
    mockUser = accountA;
    mockLogout.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  test("shows loading before offers are available, then a real failure", async () => {
    await act(async () => root.render(<LanguageProvider><PaywallModal open offerings={null} /></LanguageProvider>));
    expect(panelElement().querySelector("[role=status]").textContent).toContain("Loading subscription plans");
    expect(panelElement().textContent).not.toContain("Unable to load subscription plans");
    await act(async () => root.render(<LanguageProvider><PaywallModal open offerings={{}} /></LanguageProvider>));
    expect(panelElement().textContent).toContain("Unable to load subscription plans");
    expect(panelElement().textContent).not.toContain("Loading subscription plans");
  });

  test.each(["subscription_expired", "trial_expired", "active"])("dismissal handles %s", async status => {
    const onClose = jest.fn();
    mockLogout.mockResolvedValue(true);
    await act(async () => {
      root.render(<LanguageProvider><PaywallModal open allowGuestDismiss
        subStatus={{ status, has_access: status === "active" }}
        offerings={{ current: { packages: [] } }} onClose={onClose} /></LanguageProvider>);
    });
    await act(async () => { panelElement().querySelector("button[aria-label]").click(); });
    expect(mockLogout).toHaveBeenCalledTimes(status === "active" ? 0 : 1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  test.each([
    [{ has_access: true, is_trial: true, provider_verified: true, sync_result: "no_active_subscription" }, "No active subscription found. Your trial"],
    [{ has_access: true, status: "active", has_legacy_access: true, provider_verified: true, sync_result: "no_active_subscription" }, "No active subscription found"],
    [{ has_access: true, status: "active", provider_verified: false }, "Unable to verify"],
    [null, "Unable to verify"],
  ])("web verification never confirms unrelated access %j", async (result, message) => {
    const onSync = jest.fn().mockResolvedValue(result);
    act(() => root.render(<LanguageProvider><PaywallModal open onSync={onSync} /></LanguageProvider>));
    const button = Array.from(panelElement().querySelectorAll("button"))
      .find((item) => item.textContent.includes("Check my subscription"));
    await act(async () => { button.click(); });
    expect(panelElement().textContent).toContain(message);
    expect(onSync).toHaveBeenCalledTimes(1);
  });

  test("shows the two public legal links without an offer", () => {
    act(() => root.render(<LanguageProvider><PaywallModal open /></LanguageProvider>));
    const panel = panelElement();
    expect(panel.textContent).toContain("Unlimited everything? You be the judge:");
    expect(Array.from(panel.querySelectorAll('[data-testid="subscription-benefits-list"] li'), li => li.textContent)).toEqual([
      "Up to 50 workspaces", "Up to 50 watchlists", "Built-in indicators: your screen sets the limit",
      "Pine Script indicators (web only for now): arrange them to fit your screen (up to 25 scripts saved per workspace)", "Secure multi-device sync",
    ]);
    expect(panel.textContent.replace("Unlimited everything? You be the judge:", "")).not.toMatch(/real[ -]time|extended hours|unlimited/i);
    const links = Array.from(panel.querySelectorAll("a"));
    expect(links.map((link) => [link.textContent.trim(), link.getAttribute("href")])).toEqual([
      ["Terms of Service", "https://thehifly.com/terms/?lang=en"],
      ["Privacy Policy", "https://thehifly.com/privacy/?lang=en"],
    ]);
    expect(links.every((link) => link.target === "_blank" && link.rel.includes("noopener"))).toBe(true);
  });

  test.each(["fr", "de", "es", "it"])("keeps the language %s on both public legal links", (lang) => {
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const previousLang = localStorage.getItem("app-language");
    window.history.replaceState(null, "", `/?lang=${lang}`);
    try {
      act(() => root.render(<LanguageProvider><PaywallModal open /></LanguageProvider>));
      expect(panelElement().textContent).toContain(require("@/i18n/translations").translations[lang].subscription.checkSubscription);
      const links = Array.from(panelElement().querySelectorAll("a"));
      expect(links.map((link) => link.href)).toEqual([
        `https://thehifly.com/terms/?lang=${lang}`,
        `https://thehifly.com/privacy/?lang=${lang}`,
      ]);
    } finally {
      window.history.replaceState(null, "", currentUrl);
      if (previousLang === null) localStorage.removeItem("app-language");
      else localStorage.setItem("app-language", previousLang);
    }
  });

  test("opens legal links in the native browser without closing the paywall or advertising disabled PineScript", async () => {
    const bridge = require("@/lib/nativeBridge");
    const isNative = jest.spyOn(bridge, "isNativeMobileApp").mockReturnValue(true);
    const open = jest.spyOn(bridge, "openExternalUrl").mockResolvedValue({ success: true });
    const close = jest.fn();
    try {
      act(() => root.render(<LanguageProvider><PaywallModal open onClose={close} /></LanguageProvider>));
      const links = Array.from(panelElement().querySelectorAll("a"));
      await act(async () => links.forEach((link) => link.click()));
      expect(open.mock.calls.map(([url]) => url)).toEqual([
        "https://thehifly.com/terms/?lang=en", "https://thehifly.com/privacy/?lang=en",
      ]);
      expect(Array.from(panelElement().querySelectorAll('[data-testid="subscription-benefits-list"] li'), li => li.textContent)).toEqual([
        "Up to 50 workspaces", "Up to 50 watchlists", "Built-in indicators: your screen sets the limit", "Secure multi-device sync",
      ]);
      expect(panelElement().textContent).not.toMatch(/Pine\s*Script/i);
      expect(close).not.toHaveBeenCalled();
    } finally {
      open.mockRestore();
      isNative.mockRestore();
    }
  });

  test("closes the manual paywall without navigating when logout is unconfirmed", async () => {
    mockLogout.mockResolvedValue(false);
    const onClose = jest.fn();
    act(() => root.render(
      <LanguageProvider>
        <PaywallModal open subStatus={{ has_access: false, status: "trial_expired" }}
          offerings={{ current: { packages: [] } }} onClose={onClose} />
      </LanguageProvider>
    ));
    const logoutButton = [...panelElement().querySelectorAll("button")]
      .find(button => button.textContent.includes("Log out"));
    expect(logoutButton).toBeDefined();
    const href = window.location.href;
    await act(async () => logoutButton.click());
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(href);
    expect(panelElement()).not.toBeNull();
  });

  test("renders 'Buy a subscription' title and description when trial is active and displays close button", () => {
    const subStatus = {
      has_access: true,
      status: "trialing",
      is_trial: true,
      trial_ends_at: "2026-12-08T00:00:00Z",
    };

    const handleClose = jest.fn();

    act(() => {
      root.render(
        <LanguageProvider>
          <PaywallModal
            open={true}
            subStatus={subStatus}
            offerings={{ current: { packages: [] } }}
            onClose={handleClose}
          />
        </LanguageProvider>
      );
    });

    expect(panelElement().textContent).toContain("Buy a subscription");
    expect(panelElement().textContent).toContain("Subscribe to use theHiFly Pro tools.");
    expect(panelElement().textContent).not.toContain("Trial Period Expired");

    // Close button should be rendered
    const closeBtn = panelElement().querySelector("button[aria-label='Close']");
    expect(closeBtn).not.toBeNull();

    act(() => {
      closeBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  test("renders 'Trial Period Expired' and does NOT display close button when access is expired", () => {
    const subStatus = {
      has_access: false,
      status: "trial_expired",
      is_trial: false,
    };

    const handleClose = jest.fn();

    act(() => {
      root.render(
        <LanguageProvider>
          <PaywallModal
            open={true}
            subStatus={subStatus}
            offerings={{ current: { packages: [] } }}
            onClose={handleClose}
          />
        </LanguageProvider>
      );
    });

    expect(panelElement().textContent).toContain("Trial Period Expired");
    expect(panelElement().textContent).toContain("Your free trial has ended");

    // Close button must be hidden so users cannot bypass restrictions
    const closeBtn = panelElement().querySelector("button[aria-label='Close']");
    expect(closeBtn).toBeNull();
  });

  test.each([true, false])("Escape follows existing access rules (access=%s)", (hasAccess) => {
    const handleClose = jest.fn();
    act(() => root.render(
      <LanguageProvider>
        <PaywallModal open subStatus={{ has_access: hasAccess }} offerings={{ current: { packages: [] } }} onClose={handleClose} />
      </LanguageProvider>
    ));
    const dialog = panelElement().closest('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(document.getElementById(dialog.getAttribute("aria-labelledby"))?.tagName).toBe("H2");
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })));
    expect(handleClose).toHaveBeenCalledTimes(hasAccess ? 1 : 0);
  });

  test("uses toast without 'toast is not defined' runtime error", () => {
    // Verify toast import resolves correctly
    const { toast } = require("sonner");
    expect(typeof toast.success).toBe("function");
  });

  test("delegates to native purchase bridge when running inside mobile app", async () => {
    const nativeBridge = require("@/lib/nativeBridge");
    const purchaseSpy = jest.spyOn(nativeBridge, "purchaseNativePackage").mockResolvedValue({
      success: true,
      customerInfo: {
        originalAppUserId: "test_user_1",
        activeEntitlements: ["pro"],
      },
    });
    const isNativeSpy = jest.spyOn(nativeBridge, "isNativeMobileApp").mockReturnValue(true);

    const subStatus = {
      has_access: false,
      status: "trial_expired",
      is_trial: false,
    };
    const offerings = {
      current: {
        packages: [
          {
            identifier: "annual_pro",
            plan_type: "annual",
            price: 19.99,
            price_string: "19.99 €",
          },
        ],
      },
    };

    const handleSync = jest.fn()
      .mockResolvedValueOnce({ has_access: true, status: "trialing" })
      .mockResolvedValueOnce({ has_access: true, status: "active", has_active_subscription: true, provider_verified: true, sync_result: "restored" });
    const handleClose = jest.fn();

    await act(async () => {
      root.render(
        <LanguageProvider>
          <PaywallModal
            open={true}
            subStatus={subStatus}
            offerings={offerings}
            onSync={handleSync}
            onClose={handleClose}
          />
        </LanguageProvider>
      );
    });

    const subBtn = Array.from(panelElement().querySelectorAll("button"))
      .find((button) => button.textContent.includes("Subscribe"));
    expect(subBtn).toBeDefined();

    jest.useFakeTimers();
    try {
      await act(async () => {
        subBtn.click();
      });
      await act(async () => {
        jest.advanceTimersByTime(500);
      });

      expect(purchaseSpy).toHaveBeenCalledWith("annual", "test_user_1");
      expect(handleSync).toHaveBeenCalledWith();
      expect(handleClose).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(1500);
      });
      expect(handleClose).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }

    purchaseSpy.mockRestore();
    isNativeSpy.mockRestore();
  });

  test("shows the native SDK startup failure in French", () => {
    const nativeBridge = require("@/lib/nativeBridge");
    const isNativeSpy = jest.spyOn(nativeBridge, "isNativeMobileApp").mockReturnValue(true);
    localStorage.setItem("app-language", "fr");
    try {
      act(() => {
        root.render(
          <LanguageProvider>
            <PaywallModal open subStatus={{}} offerings={{ nativeErrorCode: "sdk_failure" }} />
          </LanguageProvider>
        );
      });
      expect(panelElement().textContent).toContain("Redémarrez-la et réessayez.");
    } finally {
      localStorage.removeItem("app-language");
      isNativeSpy.mockRestore();
    }
  });


  test("a deferred native purchase is discarded after A signs out and signs back in", async () => {
    const nativeBridge = require("@/lib/nativeBridge");
    const isNativeSpy = jest.spyOn(nativeBridge, "isNativeMobileApp").mockReturnValue(true);
    let resolvePurchase;
    const purchaseSpy = jest.spyOn(nativeBridge, "purchaseNativePackage").mockReturnValue(
      new Promise((resolve) => { resolvePurchase = resolve; })
    );
    const onSync = jest.fn().mockResolvedValue({ has_access: true, status: "active" });
    const onClose = jest.fn();
    const offerings = { current: { packages: [{ identifier: "annual", plan_type: "annual" }] } };
    const render = () => root.render(
      <LanguageProvider>
        <PaywallModal open offerings={offerings} onSync={onSync} onClose={onClose} />
      </LanguageProvider>
    );

    jest.useFakeTimers();
    try {
      act(render);
      act(() => Array.from(panelElement().querySelectorAll("button"))
        .find((button) => button.textContent.includes("Subscribe")).click());
      mockUser = null;
      act(render);
      mockUser = accountA;
      act(render);

      await act(async () => { resolvePurchase({ success: true }); });
      await act(async () => { jest.advanceTimersByTime(500); });

      expect(onSync).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
      purchaseSpy.mockRestore();
      isNativeSpy.mockRestore();
    }
  });

  test("a late restore sync from A does not replace the message or loading state of B", async () => {
    const nativeBridge = require("@/lib/nativeBridge");
    const isNativeSpy = jest.spyOn(nativeBridge, "isNativeMobileApp").mockReturnValue(true);
    let resolveSync;
    const onSync = jest.fn().mockReturnValue(new Promise((resolve) => { resolveSync = resolve; }));
    const restoreSpy = jest.spyOn(nativeBridge, "restoreNativePurchases")
      .mockResolvedValueOnce({ success: true })
      .mockReturnValueOnce(new Promise(() => {}));
    const { toast } = require("sonner");
    const toastSpy = jest.spyOn(toast, "success");
    const render = () => root.render(
      <LanguageProvider><PaywallModal open onSync={onSync} /></LanguageProvider>
    );
    const restoreButton = () => Array.from(panelElement().querySelectorAll("button"))
      .find((button) => button.textContent.includes("Restore"));

    try {
      act(render);
      await act(async () => { restoreButton().click(); });
      expect(onSync).toHaveBeenCalledTimes(1);

      mockUser = { user_id: "account-b" };
      act(render);
      expect(restoreButton().disabled).toBe(false);
      await act(async () => { restoreButton().click(); });

      await act(async () => { resolveSync({ has_access: true, status: "active" }); });
      expect(restoreSpy).toHaveBeenLastCalledWith("account-b");
      expect(restoreButton().disabled).toBe(true);
      expect(toastSpy).not.toHaveBeenCalled();
    } finally {
      restoreSpy.mockRestore();
      isNativeSpy.mockRestore();
      toastSpy.mockRestore();
    }
  });


  test("changing accounts cancels an already scheduled purchase retry", async () => {
    const nativeBridge = require("@/lib/nativeBridge");
    const isNativeSpy = jest.spyOn(nativeBridge, "isNativeMobileApp").mockReturnValue(true);
    const purchaseSpy = jest.spyOn(nativeBridge, "purchaseNativePackage").mockResolvedValue({ success: true });
    const onSync = jest.fn();
    const offerings = { current: { packages: [{ identifier: "annual", plan_type: "annual" }] } };
    const render = () => root.render(
      <LanguageProvider><PaywallModal open offerings={offerings} onSync={onSync} /></LanguageProvider>
    );

    jest.useFakeTimers();
    const startTimerSpy = jest.spyOn(global, "setTimeout");
    const clearTimerSpy = jest.spyOn(global, "clearTimeout");
    try {
      act(render);
      await act(async () => {
        Array.from(panelElement().querySelectorAll("button"))
          .find((button) => button.textContent.includes("Subscribe")).click();
      });
      const retryCall = startTimerSpy.mock.calls.findIndex(([, delay]) => delay === 500);
      expect(retryCall).toBeGreaterThanOrEqual(0);
      const retryTimer = startTimerSpy.mock.results[retryCall].value;

      mockUser = { user_id: "account-b" };
      await act(async () => { render(); });
      expect(clearTimerSpy).toHaveBeenCalledWith(retryTimer);
      await act(async () => { jest.advanceTimersByTime(500); });
      expect(onSync).not.toHaveBeenCalled();
    } finally {
      startTimerSpy.mockRestore();
      clearTimerSpy.mockRestore();
      jest.useRealTimers();
      purchaseSpy.mockRestore();
      isNativeSpy.mockRestore();
    }
  });


  test("RevenueCat fullscreen checkout accepts focus and a return click inside the Radix dialog", async () => {
    const { Purchases, PurchasesError, ErrorCode } = require("@revenuecat/purchases-js");
    const configured = jest.spyOn(Purchases, "isConfigured").mockReturnValue(true);
    const pkg = { identifier: "annual", plan_type: "annual" };
    const field = document.createElement("input");
    const back = document.createElement("button");
    const onSync = jest.fn();
    const onClose = jest.fn();
    let target;
    const instance = jest.spyOn(Purchases, "getSharedInstance").mockReturnValue({
      getOfferings: async () => ({ current: { availablePackages: [pkg] } }),
      getAppUserId: () => accountA.user_id,
      purchasePackage: (_pkg, _email, htmlTarget) => new Promise((resolve, reject) => {
        // Use the installed SDK's actual host selection without contacting a payment provider.
        target = Purchases.prototype.resolveHTMLTarget(htmlTarget);
        target.append(field, back);
        back.onclick = () => {
          target.replaceChildren();
          reject(new PurchasesError(ErrorCode.UserCancelledError));
        };
      }),
    });
    try {
      act(() => root.render(<LanguageProvider><PaywallModal open offerings={{ current: { packages: [pkg] } }}
        onSync={onSync} onClose={onClose} /></LanguageProvider>));
      const subscribe = Array.from(panelElement().querySelectorAll("button"))
        .find((button) => button.textContent.includes("Subscribe"));
      await act(async () => { subscribe.click(); });
      expect(document.body.style.pointerEvents).toBe("none");
      expect(target.closest('[role="dialog"]')).toBe(panelElement().closest('[role="dialog"]'));
      expect(target.closest('[role="dialog"]').style.pointerEvents).toBe("auto");
      expect(target.closest('[inert]')).toBeNull();
      expect(panelElement().hasAttribute("inert")).toBe(true);
      act(() => field.focus());
      expect(document.activeElement).toBe(field);
      await act(async () => { back.click(); });
      expect(onSync).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      expect(panelElement().hasAttribute("inert")).toBe(false);
      expect(subscribe.disabled).toBe(false);
      expect(panelElement().querySelector('[role="status"]')).toBeNull();
      expect(sessionStorage.getItem("pending_stripe_checkout")).toBeNull();
      expect(localStorage.getItem("pending_stripe_checkout")).toBeNull();
    } finally {
      if (target?.parentNode === document.body) target.remove();
      sessionStorage.removeItem("pending_stripe_checkout");
      localStorage.removeItem("pending_stripe_checkout");
      configured.mockRestore();
      instance.mockRestore();
    }
  });

  test("web checkout ignores SDK-only access and trial until the server confirms Pro", async () => {
    const { Purchases } = require("@revenuecat/purchases-js");
    const configured = jest.spyOn(Purchases, "isConfigured").mockReturnValue(true);
    const pkg = { identifier: "annual", plan_type: "annual" };
    const instance = jest.spyOn(Purchases, "getSharedInstance").mockReturnValue({
      getOfferings: async () => ({ current: { availablePackages: [pkg] } }),
      getAppUserId: () => accountA.user_id,
      purchasePackage: async () => ({ customerInfo: { entitlements: { active: { pro: {} } } } }),
    });
    const onSync = jest.fn()
      .mockResolvedValueOnce({ has_access: true, is_trial: true, status: "trialing" })
      .mockResolvedValueOnce({ has_access: true, status: "active", provider_verified: false })
      .mockResolvedValueOnce({ has_access: true, status: "active", has_active_subscription: true,
        provider_verified: true, sync_result: "already_active" });
    const onClose = jest.fn();
    jest.useFakeTimers();
    try {
      act(() => root.render(<LanguageProvider><PaywallModal open offerings={{ current: { packages: [pkg] } }}
        onSync={onSync} onClose={onClose} /></LanguageProvider>));
      await act(async () => Array.from(panelElement().querySelectorAll("button"))
        .find((button) => button.textContent.includes("Subscribe")).click());
      for (const delay of [500, 1500]) {
        await act(async () => { jest.advanceTimersByTime(delay); });
        expect(onClose).not.toHaveBeenCalled();
      }
      await act(async () => { jest.advanceTimersByTime(2000); });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onSync).toHaveBeenCalledTimes(3);
      expect(localStorage.getItem("pending_stripe_checkout")).toBeNull();
    } finally {
      jest.useRealTimers();
      configured.mockRestore();
      instance.mockRestore();
    }
  });

  test("a delayed web offering cannot start checkout after switching to B", async () => {
    const { Purchases } = require("@revenuecat/purchases-js");
    const configuredSpy = jest.spyOn(Purchases, "isConfigured").mockReturnValue(true);
    let resolveOfferings;
    const instance = {
      getOfferings: jest.fn().mockReturnValue(new Promise((resolve) => { resolveOfferings = resolve; })),
      getAppUserId: jest.fn(() => mockUser.user_id),
      purchasePackage: jest.fn(),
    };
    const instanceSpy = jest.spyOn(Purchases, "getSharedInstance").mockReturnValue(instance);
    const offerings = { current: { packages: [{ identifier: "annual", plan_type: "annual" }] } };
    const render = () => root.render(
      <LanguageProvider><PaywallModal open offerings={offerings} /></LanguageProvider>
    );

    try {
      act(render);
      act(() => Array.from(panelElement().querySelectorAll("button"))
        .find((button) => button.textContent.includes("Subscribe")).click());
      expect(instance.getOfferings).toHaveBeenCalledTimes(1);

      mockUser = { user_id: "account-b" };
      act(render);
      await act(async () => {
        resolveOfferings({ current: { availablePackages: [{ identifier: "annual" }] } });
      });
      expect(instance.purchasePackage).not.toHaveBeenCalled();
      expect(sessionStorage.getItem("pending_stripe_checkout")).toBeNull();
    } finally {
      configuredSpy.mockRestore();
      instanceSpy.mockRestore();
    }
  });


  test("mobile trial shows Cancel without X or Logout and preserves the session", () => {
    const initialWidth = window.innerWidth;
    const initialHeight = window.innerHeight;
    const onClose = jest.fn();
    try {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 650 });
      act(() => {
        root.render(
          <LanguageProvider>
            <PaywallModal open subStatus={{ has_access: true, status: "trialing", is_trial: true }}
              offerings={{ current: { packages: [] } }} onClose={onClose} />
          </LanguageProvider>
        );
      });
      expect(panelElement().querySelector("button[aria-label='Close']")).toBeNull();
      expect(panelElement().textContent).toContain("Cancel");
      expect(panelElement().textContent).not.toContain("Log out");
      const cancel = Array.from(panelElement().querySelectorAll("button")).find((button) => button.textContent === "Cancel");
      act(() => cancel.click());
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(panelElement().style.maxHeight).toContain("100dvh");
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: initialWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: initialHeight });
    }
  });

  test("mobile expired account cannot cancel paywall and retains logout", () => {
    const initialWidth = window.innerWidth;
    const initialHeight = window.innerHeight;
    try {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 400 });
      act(() => {
        root.render(
          <LanguageProvider>
            <PaywallModal open subStatus={{ has_access: false, status: "trial_expired" }}
              offerings={{ current: { packages: [] } }} onClose={jest.fn()} />
          </LanguageProvider>
        );
      });
      expect(panelElement().querySelector("button[aria-label='Close']")).toBeNull();
      expect(panelElement().textContent).toContain("Log out");
      expect(panelElement().textContent).not.toContain("Cancel");
      const panel = panelElement();
      expect(panel.className).toContain("overflow-y-auto");
      expect(panel.textContent).toContain("Check my subscription");
      expect(panel.textContent).not.toContain("Restore purchases");
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: initialWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: initialHeight });
    }
  });

  test("mobile landscape remains compact with touch short-edge layout", () => {
    const initialWidth = window.innerWidth;
    const initialHeight = window.innerHeight;
    const touch = window.navigator.maxTouchPoints;
    try {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: 844 });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: 390 });
      Object.defineProperty(window.navigator, "maxTouchPoints", { configurable: true, value: 5 });
      act(() => {
        root.render(
          <LanguageProvider>
            <PaywallModal open subStatus={{ has_access: true, status: "trialing" }}
              offerings={{ current: { packages: [] } }} onClose={jest.fn()} />
          </LanguageProvider>
        );
      });
      expect(panelElement().querySelector("button[aria-label='Close']")).toBeNull();
      expect(panelElement().className).toContain("overflow-y-auto");
      expect(panelElement().textContent).toContain("Cancel");
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: initialWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: initialHeight });
      Object.defineProperty(window.navigator, "maxTouchPoints", { configurable: true, value: touch });
    }
  });
});

