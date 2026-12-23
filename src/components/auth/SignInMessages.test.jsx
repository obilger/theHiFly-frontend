import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider, useTranslation } from "@/i18n/LanguageContext";
import { translations } from "@/i18n/translations";
import { authErrorKey, googleErrorKey } from "@/hooks/authMessages";
import { AuthDialog } from "./AuthDialog";

global.IS_REACT_ACT_ENVIRONMENT = true;
const mockLogin = jest.fn();
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: "/chart" }) }));
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ login: mockLogin, config: { signup_enabled: true } }),
}));

function SwitchLanguage() {
  const { setLang } = useTranslation();
  return <button id="switch" onClick={() => setLang("fr")}>fr</button>;
}

test("a visible sign-in failure follows the language without another login", async () => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mockLogin.mockRejectedValue({ response: { data: { detail: "Invalid email or password" } } });
  try {
    await act(async () => root.render(
      <LanguageProvider>
        <SwitchLanguage />
        <AuthDialog open onOpenChange={jest.fn()} />
      </LanguageProvider>
    ));
    const find = id => document.querySelector(`[data-testid="${id}"]`);
    await act(async () => find("auth-submit-button").click());
    expect(find("auth-error").textContent).toBe(translations.en.auth.invalidEmailOrPassword);
    await act(async () => document.querySelector("#switch").click());
    expect(find("auth-error").textContent).toBe(translations.fr.auth.invalidEmailOrPassword);
    expect(mockLogin).toHaveBeenCalledTimes(1);
    mockLogin.mockRejectedValueOnce({ response: { data: { detail: [{ msg: "private" }] } } });
    await act(async () => find("auth-submit-button").click());
    expect(find("auth-error").textContent).toBe(translations.fr.auth.genericError);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    localStorage.clear();
  }
});

test.each([undefined, "private", "__proto__", { msg: "private" }, [{ msg: "private" }]])(
  "unrecognized diagnostics stay private (%p)", detail => {
    expect(authErrorKey(detail)).toBe("auth.genericError");
    expect(googleErrorKey(detail)).toBe("auth.googleFailed");
  }
);

test("actionable errors have dedicated messages", () => {
  expect(authErrorKey("Too many attempts. Try again in 15 minutes.")).toBe("auth.tooManyAttempts");
  expect(googleErrorKey("access_denied")).toBe("auth.googleCancelled");
  expect(googleErrorKey("Google sign-in on iOS requires the theHiFly development build. Use email/password in Expo Go.")).toBe("auth.googleExpoGo");
});
