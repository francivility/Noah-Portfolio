/**
 * POST /api/contact — runs on the Node.js server (@astrojs/node), not pre-rendered.
 *
 * 1. Validates name / email / message server-side (strict @gmail.com rule — never trust the browser).
 * 2. Rejects bots (honeypot) and floods (5 messages / 10 min per IP).
 * 3. Sends the message to Noah's inbox via Gmail SMTP with nodemailer.
 *
 * Required environment variables (see .env.example):
 *   GMAIL_USER          the Gmail account that sends the mail (e.g. noahhagad25@gmail.com)
 *   GMAIL_APP_PASSWORD  a 16-character Google "App password" for that account
 *   CONTACT_TO          (optional) where messages go — defaults to the email on the resume
 */
import type { APIRoute } from 'astro';
import nodemailer, { type Transporter } from 'nodemailer';
import { validateContact } from '../../lib/validate';
import { site } from '../../data/site';

export const prerender = false;

const env = (k: string) => process.env[k] ?? (import.meta.env as Record<string, string | undefined>)[k];

let transporter: Transporter | null = null;
function getTransport(): Transporter | null {
  const user = env('GMAIL_USER');
  const pass = env('GMAIL_APP_PASSWORD');
  if (!user || !pass) return null;
  transporter ??= nodemailer.createTransport({ service: 'gmail', auth: { user, pass: pass.replace(/\s+/g, '') } });
  return transporter;
}

// Tiny in-memory rate limiter (per server instance)
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();
function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let raw: Record<string, unknown>;
  try {
    const type = request.headers.get('content-type') ?? '';
    raw = type.includes('application/json')
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
  } catch {
    return json(400, { ok: false, error: 'Invalid request.' });
  }

  // Honeypot: real visitors never fill this hidden field. Pretend success so bots learn nothing.
  if (raw.botcheck) return json(200, { ok: true });

  const { data, errors } = validateContact(raw);
  if (Object.keys(errors).length) return json(400, { ok: false, errors });

  let ip = 'unknown';
  try {
    ip = clientAddress;
  } catch {}
  if (rateLimited(ip)) return json(429, { ok: false, error: 'Too many messages. Please try again in a few minutes.' });

  const transport = getTransport();
  if (!transport) {
    console.error('[contact] GMAIL_USER / GMAIL_APP_PASSWORD are not set — cannot send email.');
    return json(503, { ok: false, error: `The contact form isn't configured yet. Please email ${site.email} directly.` });
  }

  try {
    await transport.sendMail({
      from: { name: 'Portfolio contact form', address: env('GMAIL_USER')! },
      to: env('CONTACT_TO') || site.email,
      replyTo: { name: data.name, address: data.email },
      subject: `New message from ${data.name}`,
      text: `Name: ${data.name}\nEmail: ${data.email}\n\n${data.message}\n`,
    });
    return json(200, { ok: true });
  } catch (err) {
    console.error('[contact] send failed:', err instanceof Error ? err.message : err);
    return json(502, { ok: false, error: `Your message couldn't be sent. Please email ${site.email} directly.` });
  }
};

export const ALL: APIRoute = () => json(405, { ok: false, error: 'Method not allowed.' });
