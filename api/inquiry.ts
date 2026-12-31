// Standalone Vercel serverless function for lead capture.
// Deployed automatically from the repo-root `api/` directory.
// Astro is pure-static (output builds to dist/), so this function handles
// the /api/inquiry POST and fans out to Resend + ntfy + SMTP + webhook.
//
// Contract with the browser:
//   200 { ok: true }                 at least one channel delivered the lead
//   4xx { ok: false, error }         the request was invalid
//   502 { ok: false, error }         channels are configured but none delivered
//   503 { ok: false, error }         no delivery channel is configured
// Channel-level detail is never returned to the browser. Failures are logged
// server-side with channel statuses only: no message body, no contact details.
import type { VercelRequest, VercelResponse } from '@vercel/node';

interface Inquiry {
  name: string;
  email: string;
  company: string;
  phone: string;
  subject: string;
  message: string;
  source: string;
}

type ChannelStatus = 'sent' | 'skipped' | 'failed';

interface ChannelResult {
  status: ChannelStatus;
  /** Short machine reason for logs (HTTP status or error code). Never user data. */
  reason?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LIMITS = {
  name: 120,
  email: 254,
  company: 160,
  phone: 40,
  subject: 200,
  message: 5000,
  source: 120,
} as const;

const CHANNEL_TIMEOUT_MS = 7000;

const DELIVERY_ERROR =
  'We could not deliver your message. Please email richard@mckellar.dev or book a call instead.';

function env(key: string, fallback = ''): string {
  return (process.env[key] ?? fallback) || '';
}

function send(res: VercelResponse, status: number, body: unknown) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}

/** Collapse a value to one line: control characters (incl. CR/LF) become spaces. */
function singleLine(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value)
    .replace(/[\p{Cc}\u2028\u2029]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Multi-line text: keeps \n and \t, drops other control characters. */
function multiLine(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]+/gu, '')
    .trim();
}

/** HTTP header values must be printable ASCII (undici throws on anything above Latin-1). */
function asciiHeader(value: string, max: number): string {
  return singleLine(value)
    .replace(/[\u2012-\u2015]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, '?')
    .slice(0, max)
    .trim();
}

function errorReason(e: unknown): string {
  if (e && typeof e === 'object') {
    const err = e as { code?: unknown; name?: unknown };
    if (typeof err.code === 'string') return err.code;
    if (typeof err.name === 'string') return err.name;
  }
  return 'error';
}

function inquiryText(inquiry: Inquiry): string {
  return (
    `Name: ${inquiry.name}\n` +
    `Email: ${inquiry.email}\n` +
    `Company: ${inquiry.company || '-'}\n` +
    `Phone: ${inquiry.phone || '-'}\n` +
    `Subject: ${inquiry.subject}\n` +
    `Source: ${inquiry.source}\n\n` +
    inquiry.message
  );
}

async function sendNtfy(inquiry: Inquiry): Promise<ChannelResult> {
  const server = env('NTFY_SERVER');
  const topic = env('NTFY_TOPIC');
  if (!server || !topic) return { status: 'skipped' };
  try {
    const url = `${server.replace(/\/+$/, '')}/${encodeURIComponent(topic)}`;
    const headers: Record<string, string> = {
      Title: asciiHeader(`New Inquiry: ${inquiry.subject}`, 160),
      Tags: 'envelope,wave',
      Priority: 'high',
      'Content-Type': 'text/plain; charset=utf-8',
    };
    const user = env('NTFY_USER');
    const pass = env('NTFY_PASS');
    if (user && pass) {
      headers['Authorization'] = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
    }
    const r = await fetch(url, {
      method: 'POST',
      headers,
      body: inquiryText(inquiry),
      signal: AbortSignal.timeout(CHANNEL_TIMEOUT_MS),
    });
    return r.ok ? { status: 'sent' } : { status: 'failed', reason: `http_${r.status}` };
  } catch (e) {
    return { status: 'failed', reason: errorReason(e) };
  }
}

// Uses its own key variable, not RESEND_API_KEY: that one also switches on
// outgoing email in the Inbox Retina endpoints.
async function sendResend(inquiry: Inquiry): Promise<ChannelResult> {
  const key = env('INQUIRY_RESEND_API_KEY');
  const from = env('INQUIRY_EMAIL_FROM');
  const to = env('INQUIRY_EMAIL_TO');
  if (!key || !from || !to) return { status: 'skipped' };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: inquiry.email,
        subject: singleLine(`New Inquiry: ${inquiry.subject}`),
        text: `New inquiry from ${inquiry.name} (${inquiry.email})\n\n${inquiryText(inquiry)}`,
      }),
      signal: AbortSignal.timeout(CHANNEL_TIMEOUT_MS),
    });
    return r.ok ? { status: 'sent' } : { status: 'failed', reason: `http_${r.status}` };
  } catch (e) {
    return { status: 'failed', reason: errorReason(e) };
  }
}

async function sendEmail(inquiry: Inquiry): Promise<ChannelResult> {
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS');
  const to = env('INQUIRY_EMAIL_TO');
  const from = env('SMTP_FROM') || user;
  if (!host || !user || !pass || !to) return { status: 'skipped' };
  try {
    const nodemailer = (await import('nodemailer')).default;
    const transporter = nodemailer.createTransport({
      host,
      port: Number(env('SMTP_PORT', '587')),
      secure: env('SMTP_SECURE', 'false') === 'true',
      auth: { user, pass },
      connectionTimeout: CHANNEL_TIMEOUT_MS,
      greetingTimeout: CHANNEL_TIMEOUT_MS,
      socketTimeout: CHANNEL_TIMEOUT_MS,
    });
    await transporter.sendMail({
      from,
      to,
      replyTo: inquiry.email,
      subject: singleLine(`New Inquiry: ${inquiry.subject}`),
      text: `New inquiry from ${inquiry.name} (${inquiry.email})\n\n${inquiryText(inquiry)}`,
    });
    return { status: 'sent' };
  } catch (e) {
    return { status: 'failed', reason: errorReason(e) };
  }
}

async function sendWebhook(inquiry: Inquiry): Promise<ChannelResult> {
  const wh = env('INQUIRY_WEBHOOK_URL');
  if (!wh) return { status: 'skipped' };
  try {
    const r = await fetch(wh, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'inquiry', ...inquiry, receivedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(CHANNEL_TIMEOUT_MS),
    });
    return r.ok ? { status: 'sent' } : { status: 'failed', reason: `http_${r.status}` };
  } catch (e) {
    return { status: 'failed', reason: errorReason(e) };
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { ok: false, error: 'Method not allowed' });
  }

  let body: unknown;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return send(res, 400, { ok: false, error: 'Invalid JSON' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return send(res, 400, { ok: false, error: 'Invalid request body.' });
  }
  const fields = body as Record<string, unknown>;

  // Honeypot: real visitors never see or fill `website`. Answer as if it worked
  // so a bot learns nothing, and deliver nothing.
  if (typeof fields.website === 'string' ? fields.website.trim() !== '' : Boolean(fields.website)) {
    return send(res, 200, { ok: true });
  }

  const name = singleLine(fields.name);
  const email = singleLine(fields.email);
  const message = multiLine(fields.message);
  const rawSubject = singleLine(fields.subject);

  if (!name || !email || !rawSubject || !message) {
    return send(res, 422, { ok: false, error: 'Missing required fields (name, email, subject, message).' });
  }
  if (email.length > LIMITS.email || !EMAIL_RE.test(email)) {
    return send(res, 422, { ok: false, error: 'Invalid email address.' });
  }
  if (name.length > LIMITS.name) {
    return send(res, 422, { ok: false, error: `Name is too long (max ${LIMITS.name} characters).` });
  }
  if (message.length > LIMITS.message) {
    return send(res, 422, { ok: false, error: `Message is too long (max ${LIMITS.message} characters).` });
  }

  // Fields the visitor does not type by hand (or that are optional) are trimmed
  // to their limit instead of rejecting the whole lead.
  const inquiry: Inquiry = {
    name,
    email,
    company: singleLine(fields.company).slice(0, LIMITS.company),
    phone: singleLine(fields.phone).slice(0, LIMITS.phone),
    subject: rawSubject.slice(0, LIMITS.subject),
    message,
    source: singleLine(fields.source).slice(0, LIMITS.source) || 'website',
  };

  const [resend, ntfy, emailResult, webhook] = await Promise.all([
    sendResend(inquiry),
    sendNtfy(inquiry),
    sendEmail(inquiry),
    sendWebhook(inquiry),
  ]);
  const channels = { resend, ntfy, email: emailResult, webhook };
  const results = Object.values(channels);
  const summary = Object.fromEntries(
    Object.entries(channels).map(([key, r]) => [key, r.reason ? `${r.status}:${r.reason}` : r.status]),
  );

  if (results.some((r) => r.status === 'sent')) {
    if (results.some((r) => r.status === 'failed')) {
      console.warn('[inquiry] delivered, but a channel failed', summary);
    }
    return send(res, 200, { ok: true });
  }

  if (results.every((r) => r.status === 'skipped')) {
    console.error('[inquiry] LEAD NOT DELIVERED: no delivery channel is configured', summary);
    return send(res, 503, { ok: false, error: DELIVERY_ERROR });
  }

  console.error('[inquiry] LEAD NOT DELIVERED: every configured channel failed', summary);
  return send(res, 502, { ok: false, error: DELIVERY_ERROR });
}
