// Display layout and native identity are independent: an iPad WebView can use
// the desktop layout without becoming an unrestricted desktop-web client.
export function canUsePineScript({ nativeMobile, isMobile, config, user }) {
  if (!nativeMobile && !isMobile) return true;
  return config?.mobile_pinescript_enabled === true || user?.allow_mobile_pinescript === true;
}

// The Vela picker is attached outside React. Until the chart publishes its
// decision, do not infer authorization from a missing global.
export function isPinePickerAllowed(scope) {
  return scope?.__canUseMobilePine === true;
}
