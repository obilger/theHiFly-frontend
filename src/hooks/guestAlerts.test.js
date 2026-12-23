import { createGuestAlerts } from "./guestAlerts";

test("guest alert lifecycle is isolated in each guest store", () => {
  const first = createGuestAlerts();
  const second = createGuestAlerts();
  const alert = first.create({ symbol: "FIXTURE", price: 10, frequency: "every" });
  expect(alert).toMatchObject({ status: "active", frequency: "every", trigger: "every", user_id: null });
  expect(second.list()).toEqual([]);
  expect(first.update(alert.id, { note: "local", user_id: "ignored" })).toMatchObject({ note: "local", user_id: null });
  expect(first.trigger(alert.id, 12)).toMatchObject({ status: "triggered", triggered_price: 12 });
  expect(first.reset(alert.id)).toMatchObject({ status: "active", triggered_price: null });
  first.remove(alert.id);
  expect(first.list()).toEqual([]);
  expect(second.list()).toEqual([]);
});
