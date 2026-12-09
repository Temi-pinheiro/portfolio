'use client';

import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { track } from '~~/lib/analytics';
import { LIFE_NAMES } from '~~/lib/metamorphosis';
import { QUIET_EDGE } from '~~/lib/quietEdge';
import { Check } from '../icons';
import { fieldLabel, textInput } from '../Mariposa/Intake/Fields';
import { StepFigure } from '../Mariposa/StepFigure';
import { primaryButton } from '../Mariposa/styles';
import { EASE_OUT_EXPO } from '../motion/Reveal';
import type { Icp } from './useIcp';

// After the last question, the same wait as the Mariposa intake's prognosis
// (Mariposa/Intake/Prognosis): the chrysalis hangs in the middle of the screen
// until the first words arrive, emerges into the butterfly, moves up, and the
// read streams in under it. Then a copy button, the read by email (with the
// mailing list as a separate, unticked choice), and the quiet next step.

const CHRYSALIS = 2;
const BUTTERFLY = 4;

const FAILURES = {
  busy: 'The ICP finder has had a busy day and is resting until tomorrow.',
  unavailable: 'The ICP finder isn’t available right now.',
  failed: 'Something went wrong before I could write your read.',
  declined: 'I couldn’t write a read from these answers.',
  cut: 'Your read stopped partway. Here’s what was written.',
} as const;

const textLink =
  'text-ink underline decoration-underline underline-offset-4 transition-colors duration-300 hover:text-accent-text';

export const Read = ({ icp }: { icp: Icp }) => {
  const { phase, read, failure, answers } = icp;
  const reduce = useReducedMotion();
  const stage = useMotionValue(CHRYSALIS);
  const [stageName, setStageName] = useState(LIFE_NAMES[CHRYSALIS]);
  // Mounted afresh for each request (keyed by attempt). A read restored from
  // an earlier visit opens already emerged.
  const [emergedOnce, setEmerged] = useState(phase !== 'thinking');
  const hasText = read.length > 0;
  const failedEmpty = phase === 'failed' && !hasText;
  const emerged = emergedOnce || failedEmpty || (Boolean(reduce) && hasText);

  useEffect(() => stage.on('change', (s) => setStageName(LIFE_NAMES[Math.round(s)])), [stage]);

  useEffect(() => {
    if (!hasText) {
      stage.set(CHRYSALIS);
      return;
    }
    if (emerged) {
      stage.set(BUTTERFLY);
      return;
    }
    const controls = animate(stage, BUTTERFLY, {
      duration: 1.8,
      ease: [0.45, 0, 0.2, 1],
      onComplete: () => setEmerged(true),
    });
    return () => controls.stop();
  }, [hasText, emerged, stage]);

  const streaming = phase === 'thinking';
  const finished = (phase === 'result' || phase === 'failed') && emerged;
  const firstName = answers.name.trim().split(/\s+/)[0];

  return (
    <div className='px-5 pb-24 md:px-10'>
      <div className='mx-auto max-w-[820px]'>
        <motion.div
          className='flex flex-col items-center justify-center'
          initial={false}
          animate={{ height: emerged ? '26svh' : '62svh' }}
          transition={{ duration: reduce ? 0 : 0.9, ease: EASE_OUT_EXPO }}
        >
          <StepFigure stage={stage} className='min-h-0 w-full flex-1' />
          <p
            aria-hidden
            className='mt-2 font-mono text-[13px] tracking-[0.08em] text-accent-text uppercase'
          >
            {stageName}
          </p>
        </motion.div>

        <AnimatePresence>
          {!emerged && (
            <motion.p
              key='waiting'
              role='status'
              className='mt-6 text-center text-[18px] leading-[1.55] text-muted'
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.4 } }}
              exit={{ opacity: 0 }}
            >
              {hasText
                ? 'Here it comes.'
                : 'Reading your answers and finding your clients. It takes under a minute.'}
            </motion.p>
          )}
        </AnimatePresence>

        {emerged && hasText && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          >
            <p className='mt-10 font-mono text-[13px] tracking-[0.08em] text-muted uppercase'>
              Your ideal clients · {answers.brand || answers.name}
            </p>
            <div
              aria-busy={streaming}
              className='article-body mt-6 [&_strong]:font-semibold [&>h2:first-child]:mt-0'
            >
              <ReactMarkdown>{read}</ReactMarkdown>
            </div>
            {streaming && (
              <span
                aria-hidden
                className='mt-4 inline-block h-5 w-2 animate-pulse bg-accent-text align-middle'
              />
            )}
          </motion.div>
        )}

        {finished && (
          <p role='status' className='sr-only'>
            {phase === 'result' ? 'Your read is ready.' : failure ? FAILURES[failure] : ''}
          </p>
        )}

        {finished && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO, delay: 0.2 }}
          >
            {phase === 'failed' && failure ? (
              <div className='mt-10 rounded-[20px] border border-line p-6 md:p-8'>
                <p className='font-display text-[clamp(24px,2.4vw,32px)] leading-[1.2]'>
                  {FAILURES[failure]}
                </p>
                <p className='mt-4 text-[18px] leading-[1.6] text-muted'>
                  Your answers are saved in this tab, so nothing’s lost.
                </p>
                {failure !== 'busy' && (
                  <button
                    type='button'
                    onClick={() => icp.submit('')}
                    className='mt-6 font-mono text-[14px] tracking-[0.03em] text-accent-text underline decoration-accent underline-offset-4'
                  >
                    Try again
                  </button>
                )}
              </div>
            ) : (
              <div className='mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-6 text-[16px] leading-[1.6] text-muted'>
                <p className='flex-1 basis-[320px]'>
                  Claude wrote this from your answers, as a first read. I read every one
                  myself.{' '}
                  <button type='button' onClick={icp.edit} className={textLink}>
                    Change your answers
                  </button>
                </p>
                <CopyRead text={read} />
              </div>
            )}

            {phase === 'result' && icp.token && <EmailCopy icp={icp} />}

            {phase === 'result' && (
              <section className='mt-16 border-t border-line pt-10'>
                <p className='font-mono text-[13px] tracking-[0.1em] text-muted uppercase'>
                  Next
                </p>
                <h2 className='mt-4 font-display text-[clamp(32px,3.6vw,52px)] leading-[1.08] tracking-[-0.02em]'>
                  {firstName ? `Now go and reach them, ${firstName}.` : 'Now go and reach them.'}
                </h2>
                <p className='mt-4 max-w-[620px] text-[18px] leading-[1.6] text-muted'>
                  Finding these people every week, reading up on each one and writing the
                  first message is work an AI agent can do for you, with you approving what
                  goes out. That’s what I build.{' '}
                  <Link
                    href='/mariposa'
                    className={textLink}
                    onClick={() => track('icp_mariposa_clicked')}
                  >
                    See how it works
                  </Link>
                </p>
                <p className='mt-4 max-w-[620px] text-[18px] leading-[1.6] text-muted'>
                  Rather do it yourself with ChatGPT or Claude?{' '}
                  <Link
                    href='/quiet-edge'
                    className={textLink}
                    onClick={() => track('icp_quiet_edge_clicked')}
                  >
                    The Quiet Edge
                  </Link>{' '}
                  is my {QUIET_EDGE.price} guide to using AI well at work.
                </p>
              </section>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
};

// Copies the read as Markdown, so it pastes cleanly into a doc or a note.
const CopyRead = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopied(true);
      track('icp_copied');
    } catch {}
  };

  return (
    <button
      type='button'
      onClick={copy}
      className='inline-flex min-h-11 items-center rounded-full border border-line px-5 font-mono text-[14px] tracking-[0.03em] text-ink transition-[border-color,scale] duration-300 hover:border-ink active:scale-[0.97]'
    >
      <span aria-live='polite'>{copied ? 'Copied' : 'Copy your read'}</span>
    </button>
  );
};

// The read by email. The list is a separate box, unticked, so a copy never
// signs anyone up. The confirmation follows the Bord waitlist form's motion,
// as the intake's "Prefer email?" does.
const EmailCopy = ({ icp }: { icp: Icp }) => {
  const { email, copyStatus, setCopyStatus, joined, sendCopy, answers } = icp;
  const gotcha = useRef<HTMLInputElement>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (copyStatus === 'sending') return;
    const data = new FormData(event.currentTarget);
    sendCopy(
      String(data.get('email') ?? '').trim(),
      data.get('notes') === 'yes',
      gotcha.current?.value ?? ''
    );
  };

  return (
    <section className='mt-14'>
      <AnimatePresence mode='wait' initial={false}>
        {copyStatus === 'sent' ? (
          <motion.div
            key='sent'
            role='status'
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          >
            <motion.span
              className='inline-flex size-12 items-center justify-center rounded-full bg-accent text-on-accent'
              initial={{ scale: 0.3, rotate: -60 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.15 }}
            >
              <Check size={24} />
            </motion.span>
            <p className='mt-5 font-display text-[clamp(28px,2.6vw,38px)] leading-[1.15]'>
              It’s on its way, {answers.name.trim().split(/\s+/)[0]}.
            </p>
            <p className='mt-4 max-w-[620px] text-[18px] leading-[1.6] text-muted'>
              Your read is going to <span className='ph-no-capture text-ink'>{email}</span>,
              from intake@temipinheiro.com. If it’s not in your inbox, check spam.
              {joined && ' You’ll get my occasional notes on finding clients too.'}
            </p>
            <button
              type='button'
              onClick={() => setCopyStatus('idle')}
              className='mt-6 font-mono text-[13px] tracking-[0.04em] text-muted underline decoration-underline underline-offset-4 transition-colors duration-300 hover:text-ink'
            >
              Wrong address? Change it
            </button>
          </motion.div>
        ) : (
          <motion.form
            key='form'
            onSubmit={submit}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
          >
            <h2 className='font-display text-[clamp(26px,2.6vw,36px)] leading-[1.15]'>
              Keep a copy.
            </h2>
            <p className='mt-3 max-w-[560px] text-[18px] leading-[1.6] text-muted'>
              I’ll email you this read, so it’s there when you start writing to these people.
            </p>
            <div className='mt-6 flex max-w-[620px] flex-col gap-4 sm:flex-row sm:items-end'>
              <label className='block flex-1'>
                <span className={fieldLabel}>Email</span>
                <input
                  name='email'
                  type='email'
                  required
                  maxLength={254}
                  autoComplete='email'
                  defaultValue={email}
                  className={`ph-no-capture ${textInput}`}
                />
              </label>
              <button
                type='submit'
                disabled={copyStatus === 'sending'}
                className={`${primaryButton} justify-center disabled:translate-y-0 disabled:cursor-wait disabled:opacity-70`}
              >
                {copyStatus === 'sending' ? 'Sending…' : 'Email me my read'}
              </button>
            </div>
            <label className='mt-5 flex max-w-[620px] cursor-pointer items-start gap-3 text-[16px] leading-[1.5] text-muted'>
              <input
                type='checkbox'
                name='notes'
                value='yes'
                className='mt-1 size-[18px] shrink-0 cursor-pointer accent-accent'
              />
              <span>
                Also send me your occasional notes on finding clients. Unsubscribe any time.
              </span>
            </label>
            <div aria-hidden className='absolute -left-[9999px] h-px w-px overflow-hidden'>
              <label>
                Leave this empty
                <input ref={gotcha} name='_gotcha' tabIndex={-1} autoComplete='off' />
              </label>
            </div>
            <AnimatePresence initial={false}>
              {(copyStatus === 'failed' || copyStatus === 'expired') && (
                <motion.p
                  key={copyStatus}
                  role='alert'
                  className='mt-5 text-[17px] leading-[1.55]'
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  {copyStatus === 'expired'
                    ? 'This read can’t be emailed any more. Copy it above instead.'
                    : 'That didn’t send. Try again in a moment, or copy it above.'}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.form>
        )}
      </AnimatePresence>
    </section>
  );
};
