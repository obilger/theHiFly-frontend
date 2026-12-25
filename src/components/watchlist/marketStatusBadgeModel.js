import { C } from "@/lib/chartTheme";

const NEUTRAL = "#787b86";
const PRE_POST = "#ff9800";

export function getMarketStatusBadge(quote) {
  if (!quote || quote.price == null) {
    return { icon: "clock", color: NEUTRAL, labelKey: "marketStatus.unavailable" };
  }

  switch (quote.marketState) {
    case "REGULAR":
      return { icon: "market-open", color: C.up, labelKey: "marketStatus.open" };
    case "PRE":
      return { icon: "market-pre", color: PRE_POST, labelKey: "marketStatus.pre" };
    case "POST":
      return { icon: "market-post", color: PRE_POST, labelKey: "marketStatus.post" };
    case "CLOSED":
      return { icon: "market-closed", color: C.down, labelKey: "marketStatus.closed" };
    case "HOLIDAY":
      return { icon: "market-holiday", color: NEUTRAL, labelKey: "marketStatus.holiday" };
    case "EXTENDED":
      return { icon: "market-extended", color: NEUTRAL, labelKey: "marketStatus.extended" };
    default:
      return {
        icon: "clock",
        color: NEUTRAL,
        labelKey: "marketStatus.unavailable",
      };
  }
}
