export const NEW_PANE_PINE_SCRIPT = `//@version=6
indicator("My indicator", overlay=false)
plot(close)`;

export const samePineSource = (a, b) =>
  typeof a === "string" && typeof b === "string" && a.trim() === b.trim();

// Script titles are display names, not workspace identities.
export function appendPineWorkspaceScript(previous, entry) {
  const scripts = Array.isArray(previous) ? previous : [];
  if (!entry?.code?.trim() || scripts.some((item) => samePineSource(item?.code, entry.code))) return scripts;
  return [...scripts, entry];
}

// The Vela snapshot may already have restored the script. The ledger, the
// picker and the editor all converge on the existing indicator in that case.
export function addPineScriptIfMissing(chart, code) {
  if (typeof code !== "string" || !code.trim()) return false;
  if (chart.indicators?.().some((indicator) => samePineSource(indicator?.source, code))) return false;
  chart.addIndicator(code);
  return true;
}
