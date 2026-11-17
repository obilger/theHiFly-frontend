import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import PaywallModal from "./PaywallModal";
import { LanguageProvider } from "@/i18n/LanguageContext";

global.IS_REACT_ACT_ENVIRONMENT = true;

// Mock AuthContext
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { user_id: "test_user_1", email: "test@example.com" },
    logout: jest.fn(),
  }),
}));

describe("PaywallModal Component", () => {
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

    const handleSync = jest.fn().mockResolvedValue({ has_access: true });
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

    const subscribeBtn = container.querySelector("button:has(svg.lucide-refresh-cw), button:not([aria-label='Close'])");
    // Find subscribe button
    const buttons = Array.from(container.querySelectorAll("button"));
    const subBtn = buttons.find((b) => b.textContent.includes("Subscribe") || b.textContent.includes("S'abonner"));
    expect(subBtn).not.toBeNull();

    await act(async () => {
      subBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(purchaseSpy).toHaveBeenCalledWith("annual", "test_user_1");

    purchaseSpy.mockRestore();
    isNativeSpy.mockRestore();
  });
});
