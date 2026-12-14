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

const accountA = { user_id: "user-123", email: "test@example.com" };
let mockUser = accountA;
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
    mockUser = accountA;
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

  test("late status and sync responses from A do not settle the requests or state of B", async () => {
    const statusA = deferred();
    const statusB = deferred();
    const syncA = deferred();
    axios.get.mockImplementation((url) => {
      if (url.endsWith("/status")) return mockUser === accountA ? statusA.promise : statusB.promise;
      return Promise.resolve({ data: { account: mockUser?.user_id } });
    });
    axios.post.mockReturnValueOnce(syncA.promise);

    await act(async () => { root.render(<TestComponent />); });
    const oldFetch = hookResult.current.fetchStatus;
    const oldSync = hookResult.current.syncRevenueCat;
    let pendingSync;
    act(() => { pendingSync = oldSync(); });

    mockUser = { user_id: "account-b" };
    await act(async () => { root.render(<TestComponent />); });
    expect(hookResult.current.subStatus).toBeNull();
    expect(hookResult.current.offerings).toEqual({ account: "account-b" });
    expect(hookResult.current.loading).toBe(true);
    const statusSignals = axios.get.mock.calls
      .filter(([url]) => url.endsWith("/status")).map(([, config]) => config.signal);
    expect(statusSignals.map((signal) => signal.aborted)).toEqual([true, false]);
    expect(axios.post.mock.calls[0][2].signal.aborted).toBe(true);

    await act(async () => {
      statusA.resolve({ data: { status: "active", has_access: true } });
      syncA.resolve({ data: { status: "active", has_access: true } });
      expect(await pendingSync).toBeNull();
      expect(await oldSync()).toBeNull();
      expect(await oldFetch()).toBeNull();
    });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(hookResult.current.subStatus).toBeNull();
    expect(hookResult.current.loading).toBe(true);

    await act(async () => {
      statusB.resolve({ data: { status: "trial_expired", has_access: false } });
    });
    expect(hookResult.current.subStatus.status).toBe("trial_expired");
    expect(hookResult.current.loading).toBe(false);
  });

  test("logout clears status and throttling even when A signs back in before the old response arrives", async () => {
    await act(async () => { root.render(<TestComponent />); });
    expect(hookResult.current.subStatus.status).toBe("active");

    const lateStatus = deferred();
    axios.get.mockReturnValueOnce(lateStatus.promise);
    let pending;
    act(() => { pending = hookResult.current.fetchStatus(); });

    mockUser = null;
    await act(async () => { root.render(<TestComponent />); });
    expect(hookResult.current.subStatus).toBeNull();
    expect(hookResult.current.loading).toBe(false);

    mockUser = accountA;
    await act(async () => { root.render(<TestComponent />); });
    const calls = axios.get.mock.calls.filter(([url]) => url.endsWith("/status"));
    expect(calls).toHaveLength(3);

    await act(async () => {
      lateStatus.resolve({ data: { status: "trial_expired", has_access: false } });
      expect(await pending).toBeNull();
    });
    expect(hookResult.current.subStatus.status).toBe("active");
  });

});

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}
