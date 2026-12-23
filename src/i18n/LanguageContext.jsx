import React, { createContext, useContext, useState, useEffect } from "react";
import { translations } from "./translations";

const LanguageContext = createContext();

const SUPPORTED_LANGUAGES = ["en", "fr", "de", "es", "it"];

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    if (typeof window !== "undefined" && window.location) {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const urlLang = searchParams.get("lang")?.toLowerCase();
        if (urlLang && SUPPORTED_LANGUAGES.includes(urlLang)) {
          return urlLang;
        }
      } catch (_) {
        // ignore URL parsing errors
      }
    }
    const saved = typeof localStorage !== "undefined" && localStorage.getItem("app-language");
    return SUPPORTED_LANGUAGES.includes(saved) ? saved : "en";
  });

  useEffect(() => {
    if (!SUPPORTED_LANGUAGES.includes(lang)) return;
    if (typeof document !== "undefined") document.documentElement.lang = lang;
    if (typeof window !== "undefined" && window.IS_THEHIFLY_NATIVE_APP === true) {
      window.ReactNativeWebView?.postMessage?.(JSON.stringify({ type: "SYNC_UI_LANGUAGE", payload: { locale: lang } }));
    }
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("app-language", lang);
    }
  }, [lang]);

  const t = (keyPath, params = {}) => {
    const keys = keyPath.split(".");
    let result = translations[lang];
    for (const k of keys) {
      if (result && result[k] !== undefined) {
        result = result[k];
      } else {
        result = null;
        break;
      }
    }

    if (!result && lang !== "en") {
      let fallback = translations.en;
      for (const k of keys) {
        if (fallback && fallback[k] !== undefined) {
          fallback = fallback[k];
        } else {
          fallback = null;
          break;
        }
      }
      result = fallback;
    }

    if (typeof result !== "string") {
      return keyPath;
    }

    return result.replace(/\{(\w+)\}/g, (_, p) => (params[p] !== undefined ? params[p] : `{${p}}`));
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    return {
      lang: "en",
      setLang: () => {},
      t: (keyPath, params = {}) => {
        const keys = keyPath.split(".");
        let result = translations.en;
        for (const k of keys) {
          if (result && result[k] !== undefined) {
            result = result[k];
          } else {
            result = null;
            break;
          }
        }
        if (typeof result !== "string") return keyPath;
        return result.replace(/\{(\w+)\}/g, (_, p) => (params[p] !== undefined ? params[p] : `{${p}}`));
      },
    };
  }
  return context;
};
