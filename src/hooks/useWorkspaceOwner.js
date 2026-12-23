import { useLayoutEffect, useMemo, useRef, useState } from "react";

// A new epoch even when returning to the same account, so abandoned async
// work from A -> B -> A cannot publish into the new A workspace.
export function useWorkspaceOwner(userId, defaults) {
  const owner = useMemo(() => ({ userId }), [userId]);
  const active = useRef(null);
  const [snapshot, setSnapshot] = useState(null);
  useLayoutEffect(() => {
    active.current = owner;
    setSnapshot(null);
    return () => {
      active.current = null;
    };
  }, [owner]);

  return {
    values: snapshot?.owner === owner ? snapshot.values : defaults,
    ...useMemo(() => ({
      isWorkspaceOwner: () => active.current === owner,
      setters: Object.fromEntries(Object.keys(defaults).map((field) => [
        field,
        (next) => {
          if (active.current !== owner) return;
          setSnapshot((previous) => {
            if (active.current !== owner) return previous;
            const values = previous?.owner === owner ? previous.values : defaults;
            return { owner, values: { ...values, [field]: typeof next === "function" ? next(values[field]) : next } };
          });
        },
      ])),
    }), [defaults, owner]),
  };
}
