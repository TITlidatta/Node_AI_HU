const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidEmail = (value) => EMAIL_RE.test(value.trim());

/** Must start with http:// or https:// and parse as a URL. */
export const isValidHttpUrl = (value) => {
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    return Boolean(new URL(trimmed).hostname);
  } catch {
    return false;
  }
};

export const hasErrors = (errors) => Object.keys(errors).length > 0;
