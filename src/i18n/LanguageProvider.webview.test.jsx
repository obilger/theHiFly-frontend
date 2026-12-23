import { act } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider, useTranslation } from "./LanguageContext";

global.IS_REACT_ACT_ENVIRONMENT = true;

function Probe() {
  const { t, setLang } = useTranslation();
  return <button onClick={() => setLang("de")}>{t("settings.fontSmall")}</button>;
}

afterEach(() => {
  delete window.IS_THEHIFLY_NATIVE_APP;
  delete window.ReactNativeWebView;
  localStorage.clear();
  document.documentElement.lang = "en";
});

test("saved locale and subsequent selection update rendered copy, document language and the native shell", () => {
  localStorage.setItem("app-language", "fr");
  window.IS_THEHIFLY_NATIVE_APP = true;
  const postMessage = jest.fn();
  window.ReactNativeWebView = { postMessage };
  const host = document.createElement("div");
  const root = createRoot(host);
  try {
    act(() => root.render(<LanguageProvider><Probe /></LanguageProvider>));
    expect(host.textContent).toBe("Petite");
    expect(document.documentElement.lang).toBe("fr");
    act(() => host.querySelector("button").click());
    expect(host.textContent).toBe("Klein");
    expect(document.documentElement.lang).toBe("de");
    expect(localStorage.getItem("app-language")).toBe("de");
    expect(postMessage.mock.calls.map(([payload]) => JSON.parse(payload))).toEqual([
      { type: "SYNC_UI_LANGUAGE", payload: { locale: "fr" } },
      { type: "SYNC_UI_LANGUAGE", payload: { locale: "de" } },
    ]);
  } finally {
    act(() => root.unmount());
  }
});
