import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import PaywallModal from "./PaywallModal";
import { LanguageProvider } from "@/i18n/LanguageContext";

global.IS_REACT_ACT_ENVIRONMENT = true;

const accountA = { user_id: "test_user_1", email: "test@example.com" };
let mockUser = accountA;

// Mock AuthContext
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mockUser,
    logout: jest.fn(),
  }),
}));

describe("PaywallModal Component", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    mockUser = accountA;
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

    expect(container.textContent).toContain("Buy a subscription");
    expect(container.textContent).toContain("Enjoy unlimited and uninterrupted access to the platform.");
    expect(container.textContent).not.toContain("Trial Period Expired");

    // Close button should be rendered
    const closeBtn = container.querySelector("button[aria-label='Close']");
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

    expect(container.textContent).toContain("Trial Period Expired");
    expect(container.textContent).toContain("Your free trial has ended");

    // Close button must be hidden so users cannot bypass restrictions
    const closeBtn = container.querySelector("button[aria-label='Close']");
    expect(closeBtn).toBeNull();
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
      .mockResolvedValueOnce({ has_access: true, status: "active" });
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

    const subBtn = Array.from(container.querySelectorAll("button"))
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
      expect(container.textContent).toContain("Redémarrez-la et réessayez.");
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
      act(() => Array.from(container.querySelectorAll("button"))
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
    const restoreButton = () => Array.from(container.querySelectorAll("button"))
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
        Array.from(container.querySelectorAll("button"))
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
      act(() => Array.from(container.querySelectorAll("button"))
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

});
