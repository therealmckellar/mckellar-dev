// Rich's booking link — opens the 30-minute advisory call directly.
export const CALENDAR_URL = 'https://calendar.mckellar.dev/richard/30min';

// Fallback when the form cannot send.
export const CONTACT_EMAIL = 'richard@mckellar.dev';

// Options for the optional "What do you need help with?" select.
export const NEED_OPTIONS = [
  '$999 AI Audit',
  'AI strategy and governance (Fractional CAIO)',
  'Building AI into our systems (Fractional FDE)',
  'Direct lending or brokerage operations',
  'A second look at a funding offer',
  'Something else',
] as const;

// Pre-select an option from the button's subject. Returns '' when unclear.
export function guessNeed(subject: string): string {
  if (/\bvs\b/i.test(subject)) return '';
  if (/audit/i.test(subject)) return NEED_OPTIONS[0];
  if (/offer review|funding offer|borrower/i.test(subject)) return NEED_OPTIONS[4];
  if (/lending|brokerage|capital|funding advisory/i.test(subject)) return NEED_OPTIONS[3];
  if (/FDE|integration|underwriting/i.test(subject)) return NEED_OPTIONS[2];
  if (/CAIO|chief ai|institute|C\.A\.P/i.test(subject)) return NEED_OPTIONS[1];
  return '';
}

// Dispatch the global "open inquiry modal" event. Any Inquire button can call
// this instead of a mailto: link. `subject` pre-fills the modal context;
// `source` tags where the inquiry originated.
export function openInquiry(opts?: { subject?: string; source?: string }): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('open-inquiry', { detail: opts ?? {} })
  );
}
