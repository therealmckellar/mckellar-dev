import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CALENDAR_URL, CONTACT_EMAIL, NEED_OPTIONS, guessNeed } from '../lib/inquiry';

interface OpenDetail {
  subject?: string;
  source?: string;
}

declare global {
  interface Window {
    __pendingInquiry?: OpenDetail | null;
    dataLayer?: Record<string, unknown>[];
  }
}

const EMPTY = { name: '', email: '', company: '', phone: '', need: '', message: '', website: '' };
type FieldKey = keyof typeof EMPTY;
type Errors = Partial<Record<'name' | 'email' | 'message', string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([tabindex="-1"]), select, textarea';

const InquiryModal: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState('General Advisory Inquiry');
  const [source, setSource] = useState('website');
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'failed'>('idle');
  const [errors, setErrors] = useState<Errors>({});

  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  const openWithDetail = useCallback((detail: OpenDetail) => {
    const nextSubject = detail.subject || 'General Advisory Inquiry';
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setSubject(nextSubject);
    setSource(detail.source || 'website');
    setForm({ ...EMPTY, need: guessNeed(nextSubject) });
    setStatus('idle');
    setErrors({});
    setOpen(true);
  }, []);

  // Listen for the global open-inquiry event dispatched by any Inquire button
  useEffect(() => {
    const handler = (e: Event) => {
      openWithDetail((e as CustomEvent<OpenDetail>).detail || {});
    };
    window.addEventListener('open-inquiry', handler);

    // Flush any click that happened prior to React hydration
    if (window.__pendingInquiry) {
      const pending = window.__pendingInquiry;
      window.__pendingInquiry = null;
      queueMicrotask(() => openWithDetail(pending));
    }

    return () => window.removeEventListener('open-inquiry', handler);
  }, [openWithDetail]);

  const close = useCallback(() => setOpen(false), []);

  // While open: move focus in, trap Tab, close on Esc, lock scroll, restore focus.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>('input')?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === last)) {
        e.preventDefault();
        first?.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (status === 'success') successRef.current?.focus();
  }, [status]);

  const update = (key: FieldKey) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, [key]: value }));
      setErrors((current) => ({ ...current, [key]: undefined }));
    };

  const fullMessage = form.need ? `Needs help with: ${form.need}\n\n${form.message}` : form.message;

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    `${fullMessage}\n\n${form.name}\n${form.email}`,
  )}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;

    const next: Errors = {};
    if (!form.name.trim()) next.name = 'Enter your name.';
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter an email address Richard can reply to.';
    if (!form.message.trim()) next.message = 'Add a sentence or two about what you need.';
    setErrors(next);
    const firstBad = Object.keys(next)[0];
    if (firstBad) {
      dialogRef.current?.querySelector<HTMLElement>(`#inquiry-${firstBad}`)?.focus();
      return;
    }

    setStatus('sending');
    try {
      const res = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          company: form.company,
          phone: form.phone,
          subject,
          message: fullMessage,
          source,
          website: form.website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      // The API can answer ok while every delivery channel failed; treat that as not sent.
      const undelivered = data.results && !Object.values(data.results).includes('sent');
      if (!res.ok || !data.ok || undelivered) {
        setStatus('failed');
        return;
      }
      setStatus('success');
      window.dataLayer?.push({ event: 'generate_lead', lead_source: source, lead_subject: subject });
    } catch {
      setStatus('failed');
    }
  };

  if (!open) return null;

  const field = (key: 'name' | 'email' | 'message') => ({
    id: `inquiry-${key}`,
    name: key,
    value: form[key],
    onChange: update(key),
    required: true,
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `inquiry-${key}-error` : undefined,
  });

  const fieldError = (key: keyof Errors) => (
    <span id={`inquiry-${key}-error`} className="inquiry-error" aria-live="polite">
      {errors[key]}
    </span>
  );

  return (
    <div
      className="inquiry-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="presentation"
    >
      <div
        ref={dialogRef}
        className="inquiry-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inquiry-title"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 id="inquiry-title" className="font-display font-bold text-xl text-on-surface leading-tight">
              Send Richard a message
            </h2>
            <p className="text-sm text-on-surface-muted mt-1">About: {subject}</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="inquiry-close">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {status === 'success' ? (
          <div className="inquiry-success">
            <h3 ref={successRef} tabIndex={-1} className="font-display font-semibold text-lg text-on-surface">
              Message sent
            </h3>
            <p className="text-sm text-on-surface-muted mt-2">
              Richard will reply to {form.email}. To skip the back and forth, pick a time now.
            </p>
            <a href={CALENDAR_URL} target="_blank" rel="noopener noreferrer" className="inquiry-submit mt-5">
              Book a 30-min call
            </a>
            <button type="button" onClick={close} className="inquiry-secondary mt-2">Close</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="inquiry-field">
                <label htmlFor="inquiry-name">Name</label>
                <input {...field('name')} autoComplete="name" className="inquiry-input" />
                {fieldError('name')}
              </div>
              <div className="inquiry-field">
                <label htmlFor="inquiry-email">Email</label>
                <input {...field('email')} type="email" autoComplete="email" className="inquiry-input" />
                {fieldError('email')}
              </div>
              <div className="inquiry-field">
                <label htmlFor="inquiry-company">Company <span>(optional)</span></label>
                <input id="inquiry-company" autoComplete="organization" className="inquiry-input" value={form.company} onChange={update('company')} />
              </div>
              <div className="inquiry-field">
                <label htmlFor="inquiry-phone">Phone <span>(optional)</span></label>
                <input id="inquiry-phone" type="tel" autoComplete="tel" className="inquiry-input" value={form.phone} onChange={update('phone')} />
              </div>
            </div>
            <div className="inquiry-field">
              <label htmlFor="inquiry-need">What do you need help with? <span>(optional)</span></label>
              <select id="inquiry-need" className="inquiry-input" value={form.need} onChange={update('need')}>
                <option value="">Not sure yet</option>
                {NEED_OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
            <div className="inquiry-field">
              <label htmlFor="inquiry-message">Message</label>
              <textarea {...field('message')} className="inquiry-input inquiry-textarea" />
              {fieldError('message')}
            </div>

            {/* Honeypot: people never see or reach this; bots fill it in. */}
            <div className="inquiry-hp" aria-hidden="true">
              <label htmlFor="inquiry-website">Website</label>
              <input id="inquiry-website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
            </div>

            <div role="alert" aria-live="assertive">
              {status === 'failed' && (
                <div className="inquiry-failed">
                  <p>Your message did not send. What you typed is still here.</p>
                  <a href={mailtoHref}>Email it to {CONTACT_EMAIL}</a>
                </div>
              )}
            </div>

            <button type="submit" disabled={status === 'sending'} className="inquiry-submit">
              {status === 'sending' ? 'Sending…' : 'Send message'}
            </button>
            <p className="text-sm text-on-surface-muted text-center">
              Prefer to talk?{' '}
              <a href={CALENDAR_URL} target="_blank" rel="noopener noreferrer" className="inquiry-link">
                Book a 30-min call
              </a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default InquiryModal;
