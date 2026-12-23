import { entitlementExpired, entitlementRecheckDelay, entitlementTiming } from "./subscriptionAccessTiming";

test("the server lease is measured from request start, not from response arrival", () => {
  const timing = entitlementTiming({ has_access: true, access_valid_for_ms: 1000 }, 100);
  expect(entitlementExpired(timing, 1099)).toBe(false);
  expect(entitlementExpired(timing, 1100)).toBe(true);
  expect(entitlementRecheckDelay(timing, 900)).toBe(200);
});

test("periodic fallback is bounded for long, undated or older-server access", () => {
  for (const ms of [null, undefined, 60 * 60 * 1000]) {
    const timing = entitlementTiming({ has_access: true, access_valid_for_ms: ms }, 100);
    expect(entitlementRecheckDelay(timing, 100)).toBe(300000);
  }
  expect(entitlementTiming({ has_access: false, access_valid_for_ms: 1000 }, 100)).toBeNull();
});
