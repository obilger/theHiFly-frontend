global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { AuthProvider, useAuth } from "./useAuth";

jest.mock("axios");

let authResult = {};
function AuthTestComponent() {
  const auth = useAuth();
  useEffect(() => {
    authResult.current = auth;
  });
  authResult.current = auth;
  return (
    <div>
      <span data-testid="user-email">{auth.user ? auth.user.email : "guest"}</span>
    </div>
  );
}

describe("useAuth automatic auth verification on active tab and deleted user", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    authResult = {};
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    jest.clearAllMocks();
    localStorage.setItem("auth_access_token", "valid-token");

    axios.get.mockImplementation((url) => {
      if (url.includes("/api/auth/config")) {
        return Promise.resolve({ data: { signup_enabled: true } });
      }
      if (url.includes("/api/auth/me")) {
        return Promise.resolve({
          data: {
            user_id: "user-456",
            email: "trader@thehifly.com",
            name: "Trader",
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
    localStorage.clear();
  });

  test("verifies auth on visibilitychange and logs user out when account is deleted (401/error)", async () => {
    await act(async () => {
      root.render(
        <AuthProvider>
          <AuthTestComponent />
        </AuthProvider>
      );
    });

    expect(container.querySelector('[data-testid="user-email"]').textContent).toBe("trader@thehifly.com");

    // Admin deletes user -> subsequent /me call ultimately returns 401.
    // The Axios response interceptor owns the single refresh attempt; checkAuth
    // must not issue a second refresh after that request rejects.
    axios.get.mockImplementation((url) => {
      if (url.includes("/api/auth/me")) {
        const error = new Error("Unauthenticated");
        error.response = { status: 401 };
        return Promise.reject(error);
      }
      return Promise.resolve({ data: {} });
    });
    axios.post.mockImplementation((url) => {
      if (url.includes("/api/auth/refresh")) {
        const error = new Error("User not found");
        error.response = { status: 401 };
        return Promise.reject(error);
      }
      return Promise.resolve({ data: {} });
    });

    // Advance time to pass minInterval
    const realDateNow = Date.now;
    Date.now = () => realDateNow() + 15000;

    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      writable: true,
      configurable: true,
    });

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    // User state should now be null/guest and local tokens removed
    expect(container.querySelector('[data-testid="user-email"]').textContent).toBe("guest");
    expect(localStorage.getItem("auth_access_token")).toBeNull();
    expect(axios.post).not.toHaveBeenCalled();

    Date.now = realDateNow;
  });
});
