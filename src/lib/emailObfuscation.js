import axios from "axios";

/**
 * Helper to safely obfuscate and handle support email interactions.
 * Email is never exposed in plain text in HTML source or initial DOM href.
 * Supports dynamic configuration from backend (/api/support/config).
 */

const DEFAULT_PARTS = ['support', 'thehifly', 'com'];
let cachedEmail = null;
let cachedDpoEmail = null;

export async function fetchSupportEmail() {
  if (cachedEmail && cachedDpoEmail) return cachedEmail;
  try {
    const backendUrl = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000";
    const res = await axios.get(`${backendUrl}/api/support/config`);
    if (res.data?.support_email) {
      cachedEmail = res.data.support_email.trim();
    }
    if (res.data?.dpo_email) {
      cachedDpoEmail = res.data.dpo_email.trim();
    }
    if (cachedEmail) return cachedEmail;
  } catch (err) {
    // Graceful fallback if backend is unreachable
  }
  cachedEmail = `${DEFAULT_PARTS[0]}@${DEFAULT_PARTS[1]}.${DEFAULT_PARTS[2]}`;
  if (!cachedDpoEmail) cachedDpoEmail = cachedEmail;
  return cachedEmail;
}

export async function fetchDpoEmail() {
  if (cachedDpoEmail) return cachedDpoEmail;
  await fetchSupportEmail();
  return cachedDpoEmail || getCachedSupportEmail();
}

export function getCachedSupportEmail() {
  return cachedEmail || `${DEFAULT_PARTS[0]}@${DEFAULT_PARTS[1]}.${DEFAULT_PARTS[2]}`;
}

export function getCachedDpoEmail() {
  return cachedDpoEmail || getCachedSupportEmail();
}

// Backward-compatible alias
export function getObfuscatedEmail() {
  return getCachedSupportEmail();
}

export function openMailClient(emailOrSubject, subjectIfEmailProvided = "") {
  let email;
  let subject;

  if (emailOrSubject && emailOrSubject.includes("@")) {
    email = emailOrSubject;
    subject = subjectIfEmailProvided;
  } else {
    email = getCachedSupportEmail();
    subject = emailOrSubject || "";
  }

  const mailtoUrl = subject
    ? `mailto:${email}?subject=${encodeURIComponent(subject)}`
    : `mailto:${email}`;
  window.location.href = mailtoUrl;
}
