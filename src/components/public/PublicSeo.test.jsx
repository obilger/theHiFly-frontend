global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import PublicSeo from "./PublicSeo";

jest.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: "/privacy/" }),
}), { virtual: true });

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    lang: "de",
    t: (key) => ({
      "landing.privacyHeader": "Datenschutzerklärung",
      "landing.privacyIntro": "Wir schützen Ihre personenbezogenen Daten gemäß der Datenschutz-Grundverordnung.",
    }[key] || key),
  }),
}), { virtual: true });

describe("PublicSeo", () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  test("sets localized canonical, metadata and reciprocal hreflang links", async () => {
    await act(async () => {
      root.render(<PublicSeo />);
    });

    expect(document.documentElement.getAttribute("lang")).toBe("de");
    expect(document.title).toBe("theHiFly — Datenschutzerklärung");
    expect(document.querySelector('link[rel="canonical"]').getAttribute("href"))
      .toBe("https://thehifly.com/privacy/?lang=de");
    expect(document.querySelector('meta[name="description"]').getAttribute("content"))
      .toContain("Wir schützen Ihre personenbezogenen Daten");
    expect(document.querySelector('link[rel="alternate"][hreflang="de"]').getAttribute("href"))
      .toBe("https://thehifly.com/privacy/?lang=de");
    expect(document.querySelector('link[rel="alternate"][hreflang="fr"]').getAttribute("href"))
      .toBe("https://thehifly.com/privacy/?lang=fr");
    expect(document.querySelector('link[rel="alternate"][hreflang="x-default"]').getAttribute("href"))
      .toBe("https://thehifly.com/privacy/");
  });
});
