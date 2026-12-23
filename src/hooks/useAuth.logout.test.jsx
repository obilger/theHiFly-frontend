import React, { act } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import { toast } from "sonner";
import { AuthProvider, useAuth } from "./useAuth";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { isNativeMobileApp, syncNativeSubscriptionUser } from "@/lib/nativeBridge";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("axios", () => ({
  defaults: {},
  interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } },
  get: jest.fn(),
  post: jest.fn(),
}));
jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));
jest.mock("@/lib/nativeBridge", () => ({
  isNativeMobileApp: jest.fn(),
  syncNativeSubscriptionUser: jest.fn(),
  addNativeGoogleOAuthCallbackListener: () => () => {},
}));

let auth;
function CaptureAuth() {
  auth = useAuth();
  return null;
}

let root;
beforeEach(async () => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("app-language", "fr");
  localStorage.setItem("auth_access_token", "obsolete-token");
  localStorage.setItem("auth_token", "obsolete-legacy-token");
  isNativeMobileApp.mockReturnValue(false);
  axios.get.mockImplementation(url => Promise.resolve({ data: url.endsWith("/me")
    ? { user_id: "logout-test", access_token: "mock-token" }
    : {} }));
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(<LanguageProvider><AuthProvider><CaptureAuth /></AuthProvider></LanguageProvider>));
  expect(auth.user.user_id).toBe("logout-test");
  expect(auth.user.access_token).toBeUndefined();
  expect(localStorage.getItem("auth_access_token")).toBeNull();
  expect(localStorage.getItem("auth_token")).toBeNull();
  localStorage.setItem("auth_access_token", "mock-legacy-access-token");
  localStorage.setItem("auth_token", "mock-legacy-token");
});

afterEach(() => {
  act(() => root.unmount());
  localStorage.clear();
});

test.each([true, false])("logout keeps the local guest state on an unconfirmed response (native=%s)", async native => {
  isNativeMobileApp.mockReturnValue(native);
  axios.post.mockRejectedValueOnce({ response: { status: 503 } });
  let confirmed;
  await act(async () => { confirmed = await auth.logout(); });
  expect(confirmed).toBe(false);
  expect(auth.user).toBeNull();
  expect(localStorage.getItem("auth_access_token")).toBeNull();
  expect(localStorage.getItem("auth_token")).toBeNull();
  expect(syncNativeSubscriptionUser).toHaveBeenLastCalledWith(null);
  expect(toast.error).toHaveBeenCalledWith("Le serveur n’a pas pu confirmer votre déconnexion.");
});

test("confirmed logout returns true without displaying a warning", async () => {
  axios.post.mockResolvedValueOnce({ data: { ok: true } });
  let confirmed;
  await act(async () => { confirmed = await auth.logout(); });
  expect(confirmed).toBe(true);
  expect(auth.user).toBeNull();
  expect(toast.error).not.toHaveBeenCalled();
});
