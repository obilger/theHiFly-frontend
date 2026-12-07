import { C } from "@/lib/chartTheme";
import { getMarketStatusBadge } from "./marketStatusBadgeModel";

describe("getMarketStatusBadge", () => {
  test.each([
    ["REGULAR", "market-open", C.up, "Market Open"],
    ["PRE", "market-pre", "#ff9800", "Pre-Market"],
    ["POST", "market-post", "#ff9800", "Post-Market"],
    ["CLOSED", "market-closed", C.down, "Market Closed"],
  ])("maps %s to the Vela badge and existing status color", (marketState, icon, color, label) => {
    expect(getMarketStatusBadge({ price: 100, marketState })).toEqual({ icon, color, label });
  });

  test("uses the neutral Vela clock when quote status is unavailable", () => {
    expect(getMarketStatusBadge(null)).toEqual({
      icon: "clock",
      color: "#787b86",
      label: "Market status unavailable",
    });
    expect(getMarketStatusBadge({ price: null, marketState: "REGULAR" }).color).toBe("#787b86");
  });
});
