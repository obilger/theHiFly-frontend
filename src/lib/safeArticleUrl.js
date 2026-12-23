export const safeArticleUrl = (value) => {
  if (
    typeof value !== "string" || value.length > 4096 ||
    !/^https?:\/\/[^/?#]/i.test(value) || /[\s\\]/u.test(value) ||
    [...value].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)
  ) return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
};
