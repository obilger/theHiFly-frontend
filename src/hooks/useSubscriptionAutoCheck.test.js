global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { useSubscription } from "./useSubscription";

jest.mock("axios");
jest.mock("@revenuecat/purchases-js", () => ({
  Purchases: {
    configure: jest.fn(),
    isConfigured: jest.fn(() => false),
    getSharedInstance: jest.fn(),
  },
}));

let mockUser = { user_id: "user-123", email: "test@example.com" };
jest.mock("./useAuth", () => ({
  useAuth: () => ({
    user: mockUser,
  }),
}));

let hookResult = {};
function TestComponent() {
  const sub = useSubscription();
  useEffect(() => {
    hookResult.current = sub;
  });
  hookResult.current = sub;
  return (
    <div data-testid="test-subscription">
      <span data-testid="has-access">{sub.subStatus?.has_access ? "yes" : "no"}</span>
      <span data-testid="show-paywall">{sub.showPaywall ? "paywall-open" : "paywall-closed"}</span>
    </div>
  );
}

describe("useSubscription hook automatic status verification", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    hookResult = {};
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    jest.clearAllMocks();
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/subscription/offerings")) {
        return Promise.resolve({ data: { packages: [] } });
      }
      if (url.includes("/api/subscription/status")) {
        return Promise.resolve({
          data: {
            has_access: true,
            status: "active",
            is_trial: false,
          },
        });
      }
      return Promise.reject(new Error("not found"));
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  test("fetches status on tab focus / visibilitychange silently", async () => {
    await act(async () => {
      root.render(<TestComponent />);
    });

    // Initial status fetch
    const statusCallsBefore = axios.get.mock.calls.filter((c) => c[0].includes("/status")).length;
    expect(statusCallsBefore).toBe(1);

    // Simulate tab becoming visible after minInterval
    const realDateNow = Date.now;
    Date.now = () => realDateNow() + 20000;

    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      writable: true,
      configurable: true,
    });

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    const statusCallsAfter = axios.get.mock.calls.filter((c) => c[0].includes("/status")).length;
    expect(statusCallsAfter).toBe(2);

    // Simulate focus within minInterval (< 15s) - should be throttled
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });

    const statusCallsThrottled = axios.get.mock.calls.filter((c) => c[0].includes("/status")).length;
    expect(statusCallsThrottled).toBe(2);

    Date.now = realDateNow;
  });

  test("activates paywall when subscription status becomes expired", async () => {
    await act(async () => {
      root.render(<TestComponent />);
    });

    expect(container.querySelector('[data-testid="show-paywall"]').textContent).toBe("paywall-closed");

    // Backend returns expired status
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/subscription/status")) {
        return Promise.resolve({
          data: {
            has_access: false,
            status: "subscription_expired",
            is_trial: false,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    await act(async () => {
      await hookResult.current.fetchStatus({ silent: true });
    });

    expect(container.querySelector('[data-testid="show-paywall"]').textContent).toBe("paywall-open");
    expect(container.querySelector('[data-testid="has-access"]').textContent).toBe("no");
  });
});
