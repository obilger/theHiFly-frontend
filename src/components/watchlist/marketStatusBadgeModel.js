import { C } from "@/lib/chartTheme";

const NEUTRAL = "#787b86";
const PRE_POST = "#ff9800";

export function getMarketStatusBadge(quote) {
  if (!quote || quote.price == null) {
    return { icon: "clock", color: NEUTRAL, label: "Market status unavailable" };
  }

  switch (quote.marketState) {
    case "REGULAR":
      return { icon: "market-open", color: C.up, label: "Market Open" };
    case "PRE":
      return { icon: "market-pre", color: PRE_POST, label: "Pre-Market" };
    case "POST":
      return { icon: "market-post", color: PRE_POST, label: "Post-Market" };
    case "CLOSED":
      return { icon: "market-closed", color: C.down, label: "Market Closed" };
    case "HOLIDAY":
      return { icon: "market-holiday", color: NEUTRAL, label: "Market Holiday" };
    case "EXTENDED":
      return { icon: "market-extended", color: NEUTRAL, label: "Extended Hours" };
    default:
      return {
        icon: "clock",
        color: NEUTRAL,
        label: quote.marketState || "Market status unavailable",
      };
  }
}
