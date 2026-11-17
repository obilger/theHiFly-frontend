import { useEffect, useState } from "react";

const PREFIX = "tv-clone-";

export const usePersistedState = (key, defaultValue) => {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw != null) return JSON.parse(raw);
    } catch (_) {}
    return defaultValue;
  });

  useEffect(() => {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
};
