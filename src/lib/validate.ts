/**
 * Contact-form validation — shared by the browser (instant feedback) and the
 * /api/contact Node endpoint (the real gate). Only @gmail.com addresses are accepted.
 */

export const LIMITS = { name: 100, message: 5000 } as const;

/**
 * Strict Gmail rule:
 *  - domain must be exactly gmail.com (no googlemail.com, no other providers, no custom domains)
 *  - username 6–30 chars of letters, digits and dots (Gmail's own sign-up rules),
 *    not starting/ending with a dot, no consecutive dots
 *  - an optional "+tag" is allowed (Gmail delivers user+tag@gmail.com to user@gmail.com)
 */
const GMAIL = /^(?=[a-z0-9.]{6,30}(?:\+|@))[a-z0-9](?:[a-z0-9]|\.(?!\.))*[a-z0-9](?:\+[a-z0-9._-]{1,64})?@gmail\.com$/i;

export const GMAIL_ERROR = 'Please use a valid Gmail address (example@gmail.com). Other email providers are not accepted.';

export function isGmail(email: string): boolean {
  return GMAIL.test(email.trim());
}

export type ContactInput = { name: string; email: string; message: string };
export type FieldErrors = Partial<Record<keyof ContactInput, string>>;

export function validateContact(raw: Partial<Record<string, unknown>>): { data: ContactInput; errors: FieldErrors } {
  const name = String(raw.name ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const email = String(raw.email ?? '').trim();
  const message = String(raw.message ?? '').trim();
  const errors: FieldErrors = {};

  if (!name) errors.name = 'Please enter your name.';
  else if (name.length > LIMITS.name) errors.name = `Name must be ${LIMITS.name} characters or fewer.`;

  if (!email) errors.email = 'Please enter your Gmail address.';
  else if (!isGmail(email)) errors.email = GMAIL_ERROR;

  if (!message) errors.message = 'Please write a message.';
  else if (message.length > LIMITS.message) errors.message = `Message must be ${LIMITS.message} characters or fewer.`;

  return { data: { name, email: email.toLowerCase(), message }, errors };
}
