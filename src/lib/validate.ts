const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export function isValidEmail(value: string) {
  return EMAIL_RE.test(value.trim());
}

/** Returns a cleaned email, or an error message. Empty is allowed when the field is optional. */
export function parseOptionalEmail(value: string | null | undefined, label: string) {
  const email = (value ?? "").trim();
  if (!email) return { email: null as string | null };
  if (!isValidEmail(email)) return { error: `Enter a valid ${label}.` };
  return { email: email.toLowerCase() };
}
