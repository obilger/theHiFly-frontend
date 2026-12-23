// One store per mounted guest identity. No network or browser storage.
const editableFields = ["price", "condition", "note", "trigger", "frequency", "expiration", "expires_at"];

function normalizedFields(payload) {
  const clean = Object.fromEntries(editableFields.filter((field) => payload[field] != null).map((field) => [field, payload[field]]));
  const trigger = clean.trigger ?? clean.frequency;
  if (trigger !== undefined) {
    clean.trigger = trigger;
    clean.frequency = trigger;
  }
  const expiration = clean.expiration ?? clean.expires_at;
  if (expiration !== undefined) {
    clean.expiration = expiration;
    clean.expires_at = expiration;
  }
  return clean;
}

export function createGuestAlerts() {
  const entries = new Map();
  let nextId = 0;
  const update = (id, patch) => {
    const current = entries.get(id);
    if (!current) throw new Error("alert_not_found");
    const updated = { ...current, ...patch };
    entries.set(id, updated);
    return updated;
  };
  return {
    list: () => [...entries.values()].reverse(),
    create: (payload) => {
      const alert = {
        status: "active", user_id: null, target: payload.target ?? "Price",
        symbol: payload.symbol, condition: "cross", trigger: "once", frequency: "once",
        expiration: null, expires_at: null, note: "",
        triggered_at: null, triggered_price: null, created_at: new Date().toISOString(),
        ...normalizedFields(payload), id: "guest-" + ++nextId,
      };
      entries.set(alert.id, alert);
      return alert;
    },
    update: (id, payload) => update(id, normalizedFields(payload)),
    remove: (id) => entries.delete(id),
    reset: (id) => update(id, { status: "active", triggered_at: null, triggered_price: null }),
    trigger: (id, price) => update(id, { status: "triggered", triggered_at: new Date().toISOString(), triggered_price: price }),
  };
}
