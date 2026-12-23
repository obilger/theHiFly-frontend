global.IS_REACT_ACT_ENVIRONMENT = true;
let mockAuthUser = null;
let mockLogin = jest.fn();
const mockReset = jest.fn();
const mockCheckAuth = jest.fn();
const mockRegister = jest.fn();

jest.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: "/chart", search: "" }),
}));

jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }) => open ? <div data-testid="dialog-root">{children}</div> : null,
  DialogContent: ({ children, closeLabel, ...props }) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }) => <h2 {...props}>{children}</h2>,
}), { virtual: true });

jest.mock("@/components/ui/tabs", () => ({
  Tabs: ({ value, children }) => <div data-testid="tabs-root" data-value={value}>{children}</div>,
  TabsList: ({ children, ...props }) => <div {...props}>{children}</div>,
  TabsTrigger: ({ value, children, ...props }) => <button data-tab-value={value} {...props}>{children}</button>,
  TabsContent: ({ children, ...props }) => <div {...props}>{children}</div>,
}), { virtual: true });

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: mockAuthUser,
    login: mockLogin,
    register: mockRegister,
    resendVerification: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: mockReset,
    checkAuth: mockCheckAuth,
    loginWithGoogle: jest.fn(),
    config: { signup_enabled: true, trial_days: 90 },
  }),
  formatApiError: (err) => err || "Error",
}), { virtual: true });

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    t: (k, params = {}) => {
      let str = k;
      if (k === "auth.passwordComplexityRequirements") {
        str = "Password must contain: {requirements}.";
      } else if (k === "auth.atLeastMinChar") {
        str = `At least ${params.min} characters`;
      } else if (k === "auth.oneUppercase") {
        str = "One uppercase letter";
      } else if (k === "auth.oneLowercase") {
        str = "One lowercase letter";
      } else if (k === "auth.oneDigit") {
        str = "One number";
      } else if (k === "auth.oneSpecial") {
        str = "One special character";
      }
      return str.replace(/\{(\w+)\}/g, (_, p) => (params[p] !== undefined ? params[p] : `{${p}}`));
    },
  }),
  LanguageProvider: ({ children }) => <div>{children}</div>,
}), { virtual: true });

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { AuthDialog } from "./AuthDialog";

describe("AuthDialog Password Visibility Toggle", () => {
  let container = null;
  let root = null;

  beforeEach(() => {
    mockAuthUser = null;
    mockLogin.mockReset();
    mockRegister.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    window.history.replaceState(null, "", "/chart");
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    container = null;
  });

  test("closes the dialog when the shared auth context receives a Google OAuth user", async () => {
    const onOpenChange = jest.fn();
    const onSuccess = jest.fn();
    const props = { open: true, onOpenChange, onSuccess };

    await act(async () => {
      root.render(<AuthDialog {...props} />);
    });
    expect(onOpenChange).not.toHaveBeenCalled();

    mockAuthUser = { user_id: "user-1", name: "Olivier", provider: "google" };
    await act(async () => {
      root.render(<AuthDialog {...props} />);
    });

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSuccess).toHaveBeenCalledWith(mockAuthUser);
  });

  test("toggles password visibility between password and text in login/register view", async () => {
    await act(async () => {
      root.render(
        <AuthDialog open={true} onOpenChange={() => {}} />
      );
    });

    const passwordInput = container.querySelector('[data-testid="auth-password-input"]');
    const toggleButton = container.querySelector('[data-testid="toggle-auth-password"]');

    expect(passwordInput).not.toBeNull();
    expect(toggleButton).not.toBeNull();

    // Initially password type
    expect(passwordInput.type).toBe("password");

    // Click toggle button -> text type
    await act(async () => {
      toggleButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(passwordInput.type).toBe("text");

    // Click toggle button again -> password type
    await act(async () => {
      toggleButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(passwordInput.type).toBe("password");
  });

  test("toggles new password and confirm password independently in reset view", async () => {
    window.history.replaceState({ idx: 4 }, "", "/chart?reset_token=fixture-reset&lang=fr#section");

    await act(async () => {
      root.render(
        <AuthDialog open={true} onOpenChange={() => {}} />
      );
    });

    const newPasswordInput = container.querySelector('[data-testid="reset-new-password-input"]');
    const confirmPasswordInput = container.querySelector('[data-testid="reset-confirm-password-input"]');
    const toggleNewBtn = container.querySelector('[data-testid="toggle-reset-new-password"]');
    const toggleConfirmBtn = container.querySelector('[data-testid="toggle-reset-confirm-password"]');

    expect(window.location.search).toBe("?lang=fr");
    expect(window.location.hash).toBe("#section");
    expect(window.history.state).toEqual({ idx: 4 });
    expect(newPasswordInput).not.toBeNull();
    expect(confirmPasswordInput).not.toBeNull();
    expect(newPasswordInput.type).toBe("password");
    expect(confirmPasswordInput.type).toBe("password");

    // Toggle new password only
    await act(async () => {
      toggleNewBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(newPasswordInput.type).toBe("text");
    expect(confirmPasswordInput.type).toBe("password");

    // Toggle confirm password as well
    await act(async () => {
      toggleConfirmBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(newPasswordInput.type).toBe("text");
    expect(confirmPasswordInput.type).toBe("text");

    // Toggle new password back
    await act(async () => {
      toggleNewBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(newPasswordInput.type).toBe("password");
    expect(confirmPasswordInput.type).toBe("text");

    // Toggle confirm password back
    await act(async () => {
      toggleConfirmBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(newPasswordInput.type).toBe("password");
    expect(confirmPasswordInput.type).toBe("password");
  });

  test("a reset link stays open when the session is already authenticated", async () => {
    mockAuthUser = { provider: "email" };
    window.history.replaceState(null, "", "/?reset_token=fixture-reset");
    const onSuccess = jest.fn();
    function Host() {
      const [open, setOpen] = React.useState(false);
      return <AuthDialog open={open} onOpenChange={setOpen} onSuccess={onSuccess} />;
    }
    await act(async () => root.render(<Host />));
    expect(container.querySelector("[data-testid=reset-new-password-input]")).not.toBeNull();
    expect(window.location.search).toBe("");
    expect(onSuccess).not.toHaveBeenCalled();
    mockCheckAuth.mockImplementationOnce(async () => { mockAuthUser = null; });
    act(() => {
      for (const input of container.querySelectorAll("input[type=password]")) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "Example123!");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await act(async () => container.querySelector("[data-testid=reset-submit-button]").click());
    expect(mockReset).toHaveBeenCalledWith("fixture-reset", "Example123!");
    expect(mockCheckAuth).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-testid=tabs-root]").getAttribute("data-value")).toBe("login");
    expect(onSuccess).not.toHaveBeenCalled();
  });

  test("displays password rules checklist and detailed complexity error on reset password", async () => {
    window.history.replaceState({ idx: 4 }, "", "/chart?reset_token=fixture-reset&lang=fr#section");

    await act(async () => {
      root.render(
        <AuthDialog open={true} onOpenChange={() => {}} />
      );
    });

    const newPasswordInput = container.querySelector('[data-testid="reset-new-password-input"]');
    const confirmPasswordInput = container.querySelector('[data-testid="reset-confirm-password-input"]');
    const submitBtn = container.querySelector('[data-testid="reset-submit-button"]');

    // Type a weak password: "abc" (missing uppercase, digit, min_length 8)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(newPasswordInput, "abc");
      newPasswordInput.dispatchEvent(new Event("input", { bubbles: true }));
      setter.call(confirmPasswordInput, "abc");
      confirmPasswordInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    // Checklist should now be visible in reset view
    const rulesContainer = container.querySelector('[data-testid="password-strength-container"]');
    expect(rulesContainer).not.toBeNull();
    const lenRule = container.querySelector('[data-testid="pwd-rule-len"]');
    expect(lenRule).not.toBeNull();
    expect(lenRule.textContent).toContain("At least 8 characters");

    // Click submit with weak password
    await act(async () => {
      submitBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const errorDiv = container.querySelector('[data-testid="auth-error"]');
    expect(errorDiv).not.toBeNull();
    expect(errorDiv.textContent).toContain("Password must contain:");
    expect(errorDiv.textContent).toContain("At least 8 characters");
    expect(errorDiv.textContent).toContain("One uppercase letter");
    expect(errorDiv.textContent).toContain("One number");
  });
  test("renders an untrusted pending email as text without interpreting HTML", async () => {
    // Previous reset-password tests change the URL; keep this test on the login route.
    window.history.replaceState(null, "", "/chart");

    const maliciousEmail = '<img src=x onerror="alert(1)">@example.com';
    mockLogin.mockRejectedValue({
      response: { data: { detail: "unconfirmed" } },
    });

    await act(async () => {
      root.render(<AuthDialog open={true} onOpenChange={() => {}} />);
    });

    const emailInput = container.querySelector('[data-testid="auth-email-input"]');
    const passwordInput = container.querySelector('[data-testid="auth-password-input"]');
    const submitButton = container.querySelector('[data-testid="auth-submit-button"]');

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(emailInput, maliciousEmail);
      emailInput.dispatchEvent(new Event("input", { bubbles: true }));
      setter.call(passwordInput, "ValidPassword123");
      passwordInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    await act(async () => {
      submitButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const pendingView = container.querySelector('[data-testid="verify-pending"]');
    expect(pendingView).not.toBeNull();
    expect(pendingView.querySelector("img")).toBeNull();
    expect(pendingView.querySelector("script")).toBeNull();
    expect(pendingView.querySelector("strong").textContent).toBe(maliciousEmail);
    expect(pendingView.textContent).toContain(maliciousEmail);
  });

  test.each(["existing expired account", "new account"])("registration without verification stays neutral: %s", async () => {
    mockRegister.mockResolvedValue({ email_verification_required: false });
    const onOpenChange = jest.fn();
    const onSuccess = jest.fn();
    await act(async () => root.render(<AuthDialog initialTab="register" open onOpenChange={onOpenChange} onSuccess={onSuccess} />));
    const input = id => container.querySelector(`[data-testid="${id}"]`);
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      for (const [id, value] of [["auth-email-input", "test@example.com"], ["auth-password-input", "ValidPassword123!"]]) {
        set.call(input(id), value);
        input(id).dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await act(async () => input("auth-submit-button").click());
    expect(mockRegister).toHaveBeenCalledWith("test@example.com", "ValidPassword123!", "");
    expect(mockLogin).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(input("registration-submitted").textContent).toContain("auth.registrationSubmitted");
    await act(async () => input("registration-sign-in").click());
    expect(input("tabs-root").dataset.value).toBe("login");
    expect(input("auth-email-input").value).toBe("test@example.com");
    expect(input("auth-password-input").value).toBe("");
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test("offers a resend when the account was created but email delivery failed", async () => {
    window.history.replaceState(null, "", "/chart");
    mockRegister.mockResolvedValue({
      email_verification_required: true,
      verification_email_sent: false,
    });
    await act(async () => root.render(<AuthDialog initialTab="register" open onOpenChange={jest.fn()} />));
    const input = (id) => container.querySelector(`[data-testid="${id}"]`);
    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      for (const [id, value] of [["auth-email-input", "pending@example.com"], ["auth-password-input", "Password123!"]]) {
        set.call(input(id), value);
        input(id).dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await act(async () => input("auth-submit-button").click());
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(input("verify-pending").textContent).toContain("auth.confirmationDeliveryFailed");
    expect(input("verify-pending").textContent).not.toContain("auth.confirmationSentTo");
    expect(input("resend-verification-button")).not.toBeNull();
    expect(input("auth-submit-button")).toBeNull();
  });
});
