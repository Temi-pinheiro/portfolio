import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { getStore } from '@netlify/blobs';
import { checkIcpAnswers, icpAnswersAsText, type IcpAnswers } from '../../src/lib/icp';
import { signRead } from '../lib/icpToken';

// The read at the end of the ICP finder (/icp). It checks the answers, streams
// Claude's read of who the visitor should sell to back to the page as it's
// written, then emails the answers and the read to Temi through Sendbyte. The
// visitor is never emailed.
//
// The same build as prognosis.mts (the /mariposa intake), with its own Blobs
// store, prompt and caps, so a busy day on one never closes the other. The
// guard: Netlify's rate limit (config below), same-origin requests only, the
// honeypot, the checks in lib/icp, and daily caps per visitor and for the
// site, so a script can't run up the API bill.
//
// The page reads newline-delimited JSON: {"t":"text","v":"…"} as text
// arrives, then {"t":"done","v":"<token>"} or {"t":"error","v":"<reason>"}.
// The token signs the finished read (lib/icpToken), so the visitor can have
// it emailed to them (icp-email.mts) and nothing else can be. Before the
// stream starts, failures are plain JSON with a status code.

const MODEL = 'claude-sonnet-5-5';
const PER_VISITOR_PER_DAY = 5;
const SITE_PER_DAY = 150;
const STORE = 'icp';

const SENDBYTE_EMAILS = 'https://api.sendbyte.africa/v1/emails';
// The intake's sender address, which Sendbyte already sends from.
const FROM = 'ICP finder <intake@temipinheiro.com>';
const INBOX = 'temitopepinheiro@gmail.com';

// The system prompt isn't in this repo, which is public. It lives in the
// site's Blobs store (key below), uploaded from a gitignored file with `npm
// run prompt:icp:push`, and is kept for a few minutes per instance, so an
// upload takes effect without a deploy. Under `netlify dev` the local Blobs
// store is empty, so it reads that file instead.
const PROMPT_KEY = 'prompt/system';
const PROMPT_FILE = 'private/icp-prompt.md';
const PROMPT_TTL = 5 * 60_000;
let cachedPrompt: { text: string; at: number } | null = null;

const loadPrompt = async () => {
  if (cachedPrompt && Date.now() - cachedPrompt.at < PROMPT_TTL) return cachedPrompt.text;
  let text = (await getStore(STORE).get(PROMPT_KEY, { type: 'text' }))?.trim() ?? '';
  if (!text && process.env.NETLIFY_DEV === 'true') {
    text = (await readFile(join(process.cwd(), PROMPT_FILE), 'utf8').catch(() => '')).trim();
  }
  if (!text) return null;
  cachedPrompt = { text, at: Date.now() };
  return text;
};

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

// Counts today's reads, for the visitor and for the site. The visitor is a
// hash of their IP and the date, so no address is stored. Blobs has no atomic
// increment; two requests in the same instant can both pass, which is fine for
// a cap on spend.
const takeFromCaps = async (ip: string) => {
  const day = new Date().toISOString().slice(0, 10);
  const store = getStore({ name: STORE, consistency: 'strong' });
  const visitor = createHash('sha256').update(`${day}\n${ip}`).digest('hex');
  const keys = { visitor: `caps/${day}/${visitor}`, site: `caps/${day}/site` };
  const [mine, all] = await Promise.all([
    store.get(keys.visitor).then(Number),
    store.get(keys.site).then(Number),
  ]);
  const used = { mine: mine || 0, all: all || 0 };
  if (used.mine >= PER_VISITOR_PER_DAY || used.all >= SITE_PER_DAY) return false;
  await Promise.all([
    store.set(keys.visitor, String(used.mine + 1)),
    store.set(keys.site, String(used.all + 1)),
  ]);
  return true;
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const mailTemi = async (answers: IcpAnswers, read: string) => {
  const key = process.env.SENDBYTE_API_KEY;
  if (!key) {
    console.error('ICP: SENDBYTE_API_KEY is not set, answers not emailed');
    return;
  }
  const rows = icpAnswersAsText(answers);
  const text = [
    ...rows.map(([label, value]) => `${label}\n${value}`),
    `The read they were shown\n\n${read}`,
  ].join('\n\n');
  const html =
    rows
      .map(
        ([label, value]) =>
          `<p style="margin:0 0 18px"><strong>${label}</strong><br>${escapeHtml(value).replace(/\n/g, '<br>')}</p>`
      )
      .join('') +
    `<p style="margin:28px 0 8px"><strong>The read they were shown</strong></p><div style="white-space:pre-wrap">${escapeHtml(read)}</div>`;

  const who = [answers.name, answers.brand].filter(Boolean).join(', ').replace(/\s+/g, ' ');
  const res = await fetch(SENDBYTE_EMAILS, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: INBOX,
      subject: `ICP finder: ${who}`,
      text,
      html,
      tags: ['icp'],
      idempotency_key: createHash('sha256').update(text).digest('hex'),
    }),
  }).catch((error: unknown) => {
    console.error('ICP: Sendbyte unreachable', error);
    return null;
  });
  if (res && !res.ok) console.error('ICP: Sendbyte', res.status, await res.text());
};

const handler = async (req: Request, context: { ip?: string }) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!sameOrigin(req)) return json({ error: 'origin' }, 403);

  const body = await req.json().catch(() => null);
  // The honeypot: a field people never see.
  if (body && typeof body === 'object' && (body as { _gotcha?: unknown })._gotcha) {
    return json({ error: 'invalid' }, 400);
  }
  const answers = checkIcpAnswers(body);
  if ('field' in answers) return json({ error: 'invalid', field: answers.field }, 400);

  const system = await loadPrompt().catch((error: unknown) => {
    console.error('ICP: prompt unavailable', error);
    return null;
  });
  if (!system) {
    console.error(`ICP: no prompt in Blobs (store ${STORE}, key ${PROMPT_KEY})`);
    return json({ error: 'unavailable' }, 503);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error('ICP: ANTHROPIC_API_KEY is not set');
    return json({ error: 'unavailable' }, 503);
  }

  const allowed = await takeFromCaps(context.ip ?? 'unknown').catch((error: unknown) => {
    // A Blobs outage shouldn't stop a real visitor; the rate limit still holds.
    console.error('ICP: caps unavailable', error);
    return true;
  });
  if (!allowed) return json({ error: 'busy' }, 429);

  const about = icpAnswersAsText(answers)
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n');

  const client = new Anthropic({ apiKey, maxRetries: 1 });
  const encoder = new TextEncoder();
  const started = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // The visitor may have closed the page; then there's no one to send to.
      const send = (event: { t: 'text' | 'done' | 'error'; v?: string }) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {}
      };
      let read = '';
      let firstText = 0;
      try {
        const message = client.beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 5000,
            betas: ['server-side-fallback-2026-07-01'],
            // If Sonnet's safety filter declines, the API carries on with
            // another model on the same stream.
            fallbacks: 'default',
            output_config: { effort: 'medium' },
            system: [
              { type: 'text', text: system, cache_control: { type: 'ephemeral' } },
            ],
            messages: [{ role: 'user', content: `<answers>\n${about}\n</answers>` }],
          },
          { signal: req.signal }
        );
        for await (const event of message) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            if (!firstText) firstText = Date.now();
            read += event.delta.text;
            send({ t: 'text', v: event.delta.text });
          }
        }
        const final = await message.finalMessage();
        console.info(
          `ICP: ${final.model}, ${final.stop_reason}, first text ${firstText ? firstText - started : '-'}ms, total ${Date.now() - started}ms, ${final.usage.output_tokens} out`
        );
        if (final.stop_reason === 'refusal' || !read.trim()) {
          send({ t: 'error', v: 'declined' });
        } else {
          send({ t: 'done', v: signRead(answers.name, read) ?? undefined });
        }
      } catch (error) {
        console.error('ICP: Claude request failed', error);
        send({ t: 'error', v: read ? 'cut' : 'failed' });
      }
      // Temi gets the answers whatever happened. Sent before the stream
      // closes, inside the function's time.
      await mailTemi(answers, read.trim() || '(No read: the request failed.)');
      try {
        controller.close();
      } catch {}
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};

export default handler;

export const config = {
  path: '/api/icp',
  method: 'POST',
  rateLimit: {
    windowSize: 60,
    windowLimit: 3,
    aggregateBy: ['ip', 'domain'],
  },
};
