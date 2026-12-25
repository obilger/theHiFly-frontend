global.IS_REACT_ACT_ENVIRONMENT = true;

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import PricingPage from "./PricingPage";
import { useAuth } from "@/hooks/useAuth";
import { translations as mockTranslations } from "@/i18n/translations";

let mockLang = "en";

jest.mock("@/hooks/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("@/hooks/useSubscription", () => ({
  useSubscription: () => { throw new Error("The showcase must not request purchase offerings"); },
}));
jest.mock("@/components/public/PublicLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/components/auth/AuthDialog", () => ({ AuthDialog: () => null }));
jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({
    t: (key, values) => values?.price
      ? `${key} ${values.price}`
      : key.split(".").reduce((entry, field) => entry?.[field], mockTranslations[mockLang]) || key,
  }),
}));

test("uses stored showcase amounts without loading purchase offerings", () => {
  useAuth.mockReturnValue({ user: null, config: { showcase_pricing: { monthly_price: 4.5, annual_price: 36 } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    act(() => root.render(<PricingPage />));
    expect(container.textContent).toContain("4,50 €");
    expect(container.textContent).toContain("3,00 €");
    expect(container.textContent).toContain("landing.billedAnnuallyAt 36,00 €");
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

test.each(["en", "fr", "de", "es", "it"])("pricing displays the same account benefits as the paywall in %s", lang => {
  mockLang = lang;
  useAuth.mockReturnValue({ user: null, config: {} });
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    act(() => root.render(<PricingPage />));
    const text = container.textContent;
    const benefits = mockTranslations[lang].subscription;
    expect(text).toContain(benefits.benefitsCallout);
    expect(Array.from(container.querySelectorAll('[data-testid="subscription-benefits-list"] li'), li => li.textContent)).toEqual(
      ["workspaceBenefit", "watchlistBenefit", "benefit2", "benefit3", "benefit4"].map(key => benefits[key])
    );
    expect(container.querySelectorAll('[data-testid="workspace-template-benefits"] li')).toHaveLength(9);
    expect(container.querySelectorAll('[data-testid="native-indicator-benefits"] li')).toHaveLength(74);
    expect(text).not.toContain(mockTranslations[lang].landing.benefitRealTime);
    expect(text.split(benefits.benefitsCallout).join("")).not.toMatch(/unlimited|illimit[ée]|real[ -]time|extended hours|temps réel|heures étendues/i);
  } finally {
    act(() => root.unmount());
    mockLang = "en";
  }
});
