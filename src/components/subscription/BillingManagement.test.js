import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BillingManagement } from "./BillingManagement";
import { billingPortalUrl } from "@/hooks/useBillingPortal";
import { translations } from "@/i18n/translations";

jest.mock("@/i18n/LanguageContext", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

test.each([
  ["apple", "subscription.billingApple"],
  ["stripe", "subscription.billingStripe"],
  ["revenuecat", "subscription.billingRevenueCat"],
  ["not-supported", "subscription.billingUnknown"],
  [undefined, "subscription.billingUnknown"],
])("shows the provider-specific billing action for %s", (billing_provider, message) => {
  const html = renderToStaticMarkup(<BillingManagement status={{ status: "active", billing_provider }} />);
  expect(html).toContain(message);
  expect(html.includes('href="https://apps.apple.com/account/subscriptions"')).toBe(billing_provider === "apple");
});

test.each([{ is_admin: true }, { has_legacy_access: true }, { status: "trialing" }])(
  "does not offer billing controls for %j",
  (override) => expect(renderToStaticMarkup(
    <BillingManagement status={{ status: "active", billing_provider: "apple", ...override }} />,
  )).toBe(""),
);

test.each(["en", "fr", "de", "es", "it"])("billing guidance exists in %s", (lang) => {
  const subscription = translations[lang].subscription;
  for (const key of ["accessUntil", "billingApple", "billingStripe", "billingRevenueCat", "billingUnknown"]) {
    expect(subscription[key]).toEqual(expect.any(String));
    expect(subscription[key].length).toBeGreaterThan(0);
  }
});

test("identified web subscribers can manage billing without provider jargon", () => {
  const html = renderToStaticMarkup(
    <BillingManagement userId="A" status={{ status: "active", billing_provider: "revenuecat" }} />,
  );
  expect(html).toContain("subscription.manageSubscription");
  expect(html).not.toContain("subscription.billingRevenueCat");
  for (const lang of ["en", "fr", "de", "es", "it"]) {
    expect(translations[lang].subscription.manageSubscription).toBeTruthy();
    expect(translations[lang].subscription.billingRevenueCat).not.toMatch(/RevenueCat/i);
  }
});

const portal = "https://api.revenuecat.com/rcbilling/v1/customerportal/example/portal";

test("prefers an active web subscription over a different store", async () => {
  const sdk = { getAppUserId: () => "A", getCustomerInfo: async () => ({
    managementURL: "https://apps.apple.com/account/subscriptions",
    subscriptionsByProductIdentifier: { annual: { store: "rc_billing", isActive: true, managementURL: portal } },
  }) };
  expect(await billingPortalUrl("A", sdk)).toBe(portal);
});

test.each([null, "https://example.org/", "http://api.revenuecat.com/rcbilling/v1/customerportal/a/portal",
  "https://api.revenuecat.com/other", "javascript:void(0)", "https://user@api.revenuecat.com/rcbilling/v1/customerportal/a/portal",
])("rejects unavailable or untrusted portal %s", async (managementURL) => {
  const sdk = { getAppUserId: () => "A", getCustomerInfo: async () => ({ managementURL }) };
  expect(await billingPortalUrl("A", sdk)).toBeNull();
});

test("customer-level URL requires the same account before and after the request", async () => {
  const sdk = { getAppUserId: jest.fn().mockReturnValue("A"), getCustomerInfo: jest.fn().mockResolvedValue({ managementURL: portal }) };
  expect(await billingPortalUrl("B", sdk)).toBeNull();
  expect(sdk.getCustomerInfo).not.toHaveBeenCalled();
  expect(await billingPortalUrl("A", sdk)).toBe(portal);
  sdk.getAppUserId.mockReturnValueOnce("A").mockReturnValueOnce("B");
  expect(await billingPortalUrl("A", sdk)).toBeNull();
});


test.each([true, false])("portal is the only web action when renewal is stopped: %s", stopped => {
  const status = { status: "active", billing_provider: "revenuecat", cancel_at_period_end: stopped,
    auto_renew: !stopped, can_cancel_web: true, subscription_expires_at: "2030-01-03T00:00:00Z" };
  const html = renderToStaticMarkup(<BillingManagement userId="A" status={status} />);
  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toContain("subscription.manageSubscription");
  expect(html.includes("subscription.renewalStopped")).toBe(stopped);
});
