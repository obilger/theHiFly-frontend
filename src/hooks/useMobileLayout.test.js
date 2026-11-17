import { shouldUseMobileLayout } from "./useMobileLayout";

describe("shouldUseMobileLayout", () => {
  test("keeps a desktop browser in desktop mode when its window is short", () => {
    expect(shouldUseMobileLayout(1400, 700, 0)).toBe(false);
    expect(shouldUseMobileLayout(1200, 650, 0)).toBe(false);
  });

  test("uses mobile layout for narrow viewports", () => {
    expect(shouldUseMobileLayout(390, 844, 0)).toBe(true);
    expect(shouldUseMobileLayout(700, 1000, 0)).toBe(true);
  });

  test("keeps tablet landscape support for touch devices", () => {
    expect(shouldUseMobileLayout(1024, 700, 5)).toBe(true);
  });

  test("does not classify a non-touch desktop landscape viewport as mobile", () => {
    expect(shouldUseMobileLayout(1440, 900, 0)).toBe(false);
  });
});
