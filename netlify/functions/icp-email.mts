import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { ICP_LIMITS } from '../../src/lib/icp';
import { checkRead } from '../lib/icpToken';
import { escapeHtml, readToHtml } from '../lib/readToHtml';

// "Email me my read" under the ICP finder's read (/icp). It sends the visitor
// their read through Sendbyte and, only if they ticked the box, adds them to
// the "ICP finder: notes" list.
//
// The intake never emails visitors, because a form that mails any address it's
// given can send mail from this domain to anyone. This one only sends a read
// the site wrote: the read comes back with the token icp.mts signed it with
// (lib/icpToken), under a day old, and each read can be sent at most twice (a
// second try covers a mistyped address). With the caps on reads in icp.mts,
// that bounds what anyone can send. It's a Netlify function for the rate
// limit below.

const SENDBYTE = 'https://api.sendbyte.africa/v1';
const BRAND = '57e33839-04b9-4fa0-a076-4da7fee55def';
// "ICP finder: notes", single opt-in: Sendbyte never sent the double opt-in
// confirmation to people added through the API (see the Quiet Edge list).
const LIST = '4c6d7483-2f58-4771-a12c-66b686afd97f';
const FROM = 'Temi Pinheiro <intake@temipinheiro.com>';
const REPLY_TO = 'temitopepinheiro@gmail.com';
const SENDS_PER_READ = 2;
const READ_LIMIT = 16000;

const json = (body: unknown, status: number) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const sameOrigin = (req: Request) => {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
};

const message = (first: string, read: string, joined: boolean) => {
  const intro = [
    `Hi ${first || 'there'},`,
    'Thanks for trying the ICP finder. Here’s your read, as you asked.',
    'If any of it is off, or you go after one of these clients, reply and tell me how it goes. I read every reply.',
    'Temi',
  ];
  const footer = joined
    ? 'You asked for a copy at temipinheiro.com/icp, and for my occasional notes on finding clients. Every note has an unsubscribe link.'
    : 'You asked for this copy at temipinheiro.com/icp. It’s a one-off: you’re not on any list.';
  const text = [...intro, '---', read, '---', footer].join('\n\n');
  const p = 'margin:0 0 16px;font-size:16px;line-height:1.6;color:#1a1a1a';
  const html = `<div style="max-width:620px;font-family:Georgia,serif">
${intro.map((line) => `<p style="${p}">${escapeHtml(line)}</p>`).join('\n')}
<hr style="border:0;border-top:1px solid #ddd;margin:28px 0">
${readToHtml(read)}
<hr style="border:0;border-top:1px solid #ddd;margin:28px 0">
<p style="margin:0;font-size:13px;line-height:1.5;color:#666">${escapeHtml(footer)}</p>
</div>`;
  return { text, html };
};

const handler = async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403);

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') return json({ error: 'invalid' }, 400);
  // The honeypot: anything that fills it in gets a success and no email.
  if (body._gotcha) return json({ ok: true, joined: false }, 200);

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'invalid', field: 'email' }, 400);
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const read = typeof body.read === 'string' ? body.read : '';
  if (!name || name.length > ICP_LIMITS.name || !read.trim() || read.length > READ_LIMIT) {
    return json({ error: 'invalid' }, 400);
  }
  const consent = body.consent === true;

  const key = process.env.SENDBYTE_API_KEY;
  if (!key) {
    console.error('ICP email: SENDBYTE_API_KEY is not set');
    return json({ error: 'unavailable' }, 503);
  }
  const sig = checkRead(body.token, name, read);
  if (!sig) return json({ error: 'expired' }, 403);

  // At most SENDS_PER_READ emails per read. Like the caps, not atomic, which
  // is fine for a bound.
  const store = getStore({ name: 'icp', consistency: 'strong' });
  const sentKey = `sent/${sig}`;
  const sent = Number(await store.get(sentKey).catch(() => null)) || 0;
  if (sent >= SENDS_PER_READ) return json({ error: 'used' }, 429);

  const first = name.split(/\s+/)[0];
  const res = await fetch(`${SENDBYTE}/emails`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: email,
      reply_to: REPLY_TO,
      subject: 'Your ideal clients, from the ICP finder',
      ...message(first, read.trim(), consent),
      tags: ['icp-copy'],
      // A double click is one email.
      idempotency_key: createHash('sha256').update(`${sig}\n${email.toLowerCase()}`).digest('hex'),
    }),
  }).catch((error: unknown) => {
    console.error('ICP email: Sendbyte unreachable', error);
    return null;
  });
  if (!res?.ok) {
    if (res) console.error('ICP email: Sendbyte', res.status, await res.text());
    return json({ error: 'send_failed' }, 502);
  }
  await store.set(sentKey, String(sent + 1)).catch((error: unknown) => {
    console.error('ICP email: could not count the send', error);
  });

  // The list, only with the box ticked. The copy has already gone, so a
  // failure here is logged and the page is told.
  let joined = false;
  if (consent) {
    const added = await fetch(`${SENDBYTE}/brands/${BRAND}/lists/${LIST}/subscribers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        name,
        attributes: { source: 'icp-finder', consented_at: new Date().toISOString() },
      }),
    }).catch((error: unknown) => {
      console.error('ICP list: Sendbyte unreachable', error);
      return null;
    });
    if (added?.ok) {
      // Someone who unsubscribed before is skipped by Sendbyte; that's
      // theirs to undo, so the page says the same thing either way.
      joined = true;
    } else if (added) {
      console.error('ICP list: Sendbyte', added.status, await added.text());
    }
  }

  return json({ ok: true, joined }, 200);
};

export default handler;

export const config = {
  path: '/api/icp/email',
  method: 'POST',
  rateLimit: {
    windowSize: 60,
    windowLimit: 3,
    aggregateBy: ['ip', 'domain'],
  },
};
