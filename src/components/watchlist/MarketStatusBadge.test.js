import { C } from "@/lib/chartTheme";
import { translations } from "@/i18n/translations";
import { getMarketStatusBadge } from "./marketStatusBadgeModel";

describe("getMarketStatusBadge", () => {
  const cases = [
    ["REGULAR", "market-open", C.up, "open"],
    ["PRE", "market-pre", "#ff9800", "pre"],
    ["POST", "market-post", "#ff9800", "post"],
    ["CLOSED", "market-closed", C.down, "closed"],
    ["HOLIDAY", "market-holiday", "#787b86", "holiday"],
    ["EXTENDED", "market-extended", "#787b86", "extended"],
    ["UNKNOWN", "clock", "#787b86", "unavailable"],
  ];
  test.each(cases)("maps %s to the Vela badge, color and translation key", (marketState, icon, color, key) => {
    expect(getMarketStatusBadge({ price: 100, marketState })).toEqual({ icon, color, labelKey: `marketStatus.${key}` });
  });
  test("uses the same neutral translation for missing prices or unrecognized provider states", () => {
    const neutral = { icon: "clock", color: "#787b86", labelKey: "marketStatus.unavailable" };
    expect(getMarketStatusBadge(null)).toEqual(neutral);
    expect(getMarketStatusBadge({ price: null, marketState: "REGULAR" })).toEqual(neutral);
    expect(getMarketStatusBadge({ price: 10, marketState: "POSTPOST" })).toEqual(neutral);
    expect(getMarketStatusBadge({ price: 10 })).toEqual(neutral);
  });
  test.each(["en", "fr", "de", "es", "it"])("has all seven explanatory labels in %s without provider strings", lang => {
    const catalog = translations[lang].marketStatus;
    for (const [, , , key] of cases) {
      expect(typeof catalog[key]).toBe("string");
      expect(catalog[key].trim().length).toBeGreaterThan(10);
      if (lang !== "en") expect(catalog[key]).not.toBe(translations.en.marketStatus[key]);
    }
  });
});
