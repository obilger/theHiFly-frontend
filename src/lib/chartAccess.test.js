import { resolveChartAccess } from "./chartAccess";
const A = { user_id: "A" };
const B = { user_id: "B" };

test("only affirmative current-account rights expose private chart identity", () => {
  for (const decision of [undefined, null, false, "true"]) {
    expect(resolveChartAccess(A, decision).user).toBeNull();
  }
  expect(resolveChartAccess(A, true).user).toBe(A);
  expect(resolveChartAccess(null, true).user).toBeNull();
});

test("loss or restoration of rights and an account switch reset the chart subtree", () => {
  const active = resolveChartAccess(A, true);
  const expired = resolveChartAccess(A, false);
  expect(active.key).not.toBe(expired.key);
  expect(resolveChartAccess(A, true).key).toBe(active.key);
  expect(resolveChartAccess(B, false).key).not.toBe(expired.key);
  expect(resolveChartAccess(null, false).key).not.toBe(expired.key);
});
