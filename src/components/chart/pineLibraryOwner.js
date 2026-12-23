let currentOwner = null;
const listeners = new Set();

export function setPineLibraryOwner(userId) {
  currentOwner = userId ? { userId } : null;
  listeners.forEach((listener) => listener());
}
export const getPineLibraryOwner = () => currentOwner;
export const subscribePineLibraryOwner = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
