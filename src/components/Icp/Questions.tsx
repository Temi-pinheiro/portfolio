'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import {
  CLIENTS_SO_FAR,
  CRAFTS,
  ICP_LIMITS as LIMITS,
  PRICE_BANDS,
  PRICING,
  REACH,
  WANTS,
  type IcpAnswers,
} from '~~/lib/icp';
import { Chips, fieldLabel, textInput } from '../Mariposa/Intake/Fields';
import { primaryButton } from '../Mariposa/styles';
import { EASE_OUT_EXPO } from '../motion/Reveal';
import type { Icp } from './useIcp';

// One question per screen, as in the Mariposa intake (Mariposa/Intake/
// Questions). Enter moves on (⌘/Ctrl+Enter in a text box, where Enter is a new
// line); a chip picked with the pointer on the one-answer craft screen moves
// on by itself. The browser's own required checks guard each screen, and the
// one check it can't do (at least one box ticked) is done here.

type Screen = {
  title: string;
  hint?: string;
  // The screen has a text box, so Enter is a new line there.
  multiline?: boolean;
  problem?: (a: IcpAnswers) => string | null;
};

export const SCREENS: Screen[] = [
  {
    title: 'First, who am I talking to?',
    hint: 'Ten questions about your work, then a free read on your ideal clients, written while you wait. A link to your work helps, if you have one.',
  },
  {
    title: 'What do you sell, mostly?',
    hint: 'Pick the closest. You’ll say it in your own words next.',
  },
  {
    title: 'Describe what you sell.',
    hint: 'What you do, and what a client has when you’re done. A few sentences is plenty.',
    multiline: true,
  },
  {
    title: 'What are you best at?',
    hint: 'The part of the work people praise, come back for, or couldn’t do without you. Skills from outside your services count too.',
    multiline: true,
  },
  {
    title: 'Which industries do you know from the inside?',
    hint: 'Optional. Past jobs, past clients, something you studied or grew up around. Inside knowledge is often the shortest way to a good client.',
    multiline: true,
  },
  {
    title: 'Who have you worked for so far?',
    hint: 'Tick all that apply.',
    problem: (a) =>
      a.clients.length ? null : 'Tick at least one, even if it’s “No paying clients yet”.',
  },
  {
    title: 'Tell me about your best client, and your worst.',
    hint: 'Optional, and the most useful answer here. Who they were, what the work was, and what made it good or bad.',
    multiline: true,
  },
  {
    title: 'What does a typical project, or a month of work, cost a client?',
    hint: 'In US dollars, or the nearest band in your currency.',
  },
  {
    title: 'Where are you, and who can you work with?',
    hint: 'Time zones, language and travel shape who you can reach.',
  },
  {
    title: 'What do you want from your next clients?',
    hint: 'Tick any that fit, and add anything else I should know.',
    multiline: true,
  },
];

const textArea = `${textInput} min-h-[140px] resize-y leading-[1.55]`;
const quietButton =
  'min-h-11 font-mono text-[14px] tracking-[0.03em] text-muted transition-colors duration-300 hover:text-ink';

export const Questions = ({ icp }: { icp: Icp }) => {
  const { step, setStep, answers, update, submit } = icp;
  const last = SCREENS.length - 1;
  const screen = SCREENS[step];
  const [problem, setProblem] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);
  const form = useRef<HTMLFormElement>(null);
  const gotcha = useRef<HTMLInputElement>(null);

  // Each new screen starts at its first field (the picked chip, if there is
  // one), once it has mounted. With a coarse pointer that would bring up the
  // keyboard over the question, so the heading takes focus instead. Done in
  // the form's ref callback: AnimatePresence mounts the new form only after
  // the old one has left.
  const heading = useRef<HTMLHeadingElement>(null);
  const focusOnMount = useRef(false);
  const attachForm = (element: HTMLFormElement | null) => {
    form.current = element;
    if (!element || !focusOnMount.current) return;
    focusOnMount.current = false;
    requestAnimationFrame(() => {
      const field = element.querySelector<HTMLElement>(
        'input:checked, input:not([tabindex="-1"]), textarea'
      );
      if (field && matchMedia('(pointer: fine)').matches) field.focus();
      else heading.current?.focus();
    });
  };

  const go = (to: number) => {
    focusOnMount.current = true;
    setProblem(null);
    setDirection(to > step ? 1 : -1);
    setStep(to);
  };

  const next = (event?: FormEvent) => {
    event?.preventDefault();
    const issue = screen.problem?.(answers) ?? null;
    if (issue) {
      setProblem(issue);
      return;
    }
    if (step === last) submit(gotcha.current?.value ?? '');
    else go(step + 1);
  };

  // A chip picked by pointer on the craft screen: a beat to see it land, then
  // on. "Something else" waits for its text box.
  const pickThenNext = (value: string) => {
    if (value === 'Something else') return;
    setTimeout(() => form.current?.requestSubmit(), 280);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };

  const body = () => {
    switch (step) {
      case 0:
        return (
          <div className='grid gap-6 md:grid-cols-2'>
            <label className='block'>
              <span className={fieldLabel}>Your name</span>
              <input
                required
                maxLength={LIMITS.name}
                autoComplete='name'
                value={answers.name}
                onChange={(e) => update('name', e.target.value)}
                className={textInput}
              />
            </label>
            <label className='block'>
              <span className={fieldLabel}>Business or brand (optional)</span>
              <input
                maxLength={LIMITS.brand}
                autoComplete='organization'
                value={answers.brand}
                onChange={(e) => update('brand', e.target.value)}
                className={textInput}
              />
            </label>
            <label className='block md:col-span-2'>
              <span className={fieldLabel}>Website or portfolio (optional)</span>
              {/* Not type=url: it rejects "mywork.com", which is how people type it. */}
              <input
                maxLength={LIMITS.website}
                inputMode='url'
                autoComplete='url'
                autoCapitalize='none'
                spellCheck={false}
                placeholder='yourwork.com'
                value={answers.website}
                onChange={(e) => update('website', e.target.value)}
                className={textInput}
              />
            </label>
          </div>
        );
      case 1:
        return (
          <>
            <Chips
              name='craft'
              legend={screen.title}
              options={CRAFTS}
              required
              value={answers.craft}
              onChange={(value) => update('craft', value)}
              onPick={pickThenNext}
            />
            {answers.craft === 'Something else' && (
              <label className='mt-6 block max-w-[560px]'>
                <span className={fieldLabel}>In a few words</span>
                <input
                  required
                  autoFocus
                  maxLength={LIMITS.craftOther}
                  value={answers.craftOther}
                  onChange={(e) => update('craftOther', e.target.value)}
                  className={textInput}
                />
              </label>
            )}
          </>
        );
      case 2:
        return (
          <label className='block'>
            <span className='sr-only'>{screen.title}</span>
            <textarea
              required
              maxLength={LIMITS.services}
              rows={5}
              value={answers.services}
              onChange={(e) => update('services', e.target.value)}
              className={textArea}
            />
          </label>
        );
      case 3:
        return (
          <label className='block'>
            <span className='sr-only'>{screen.title}</span>
            <textarea
              required
              maxLength={LIMITS.strengths}
              rows={5}
              value={answers.strengths}
              onChange={(e) => update('strengths', e.target.value)}
              className={textArea}
            />
          </label>
        );
      case 4:
        return (
          <label className='block'>
            <span className='sr-only'>{screen.title}</span>
            <textarea
              maxLength={LIMITS.industries}
              rows={4}
              value={answers.industries}
              onChange={(e) => update('industries', e.target.value)}
              className={textArea}
            />
          </label>
        );
      case 5:
        return (
          <Chips
            multiple
            name='clients'
            legend={screen.title}
            options={CLIENTS_SO_FAR}
            value={answers.clients}
            onChange={(value) => {
              setProblem(null);
              update('clients', value);
            }}
          />
        );
      case 6:
        return (
          <div className='grid gap-6'>
            <label className='block'>
              <span className={fieldLabel}>Your best client</span>
              <textarea
                maxLength={LIMITS.bestClient}
                rows={3}
                value={answers.bestClient}
                onChange={(e) => update('bestClient', e.target.value)}
                className={`${textArea} min-h-[110px]`}
              />
            </label>
            <label className='block'>
              <span className={fieldLabel}>Your worst client</span>
              <textarea
                maxLength={LIMITS.worstClient}
                rows={3}
                value={answers.worstClient}
                onChange={(e) => update('worstClient', e.target.value)}
                className={`${textArea} min-h-[110px]`}
              />
            </label>
          </div>
        );
      case 7:
        return (
          <>
            <Chips
              name='price'
              legend={screen.title}
              options={PRICE_BANDS}
              required
              value={answers.price}
              onChange={(value) => update('price', value)}
            />
            {/* The chips' own legend is for screen readers; this is its visible twin. */}
            <p aria-hidden className={`${fieldLabel} mt-9 mb-3`}>
              How you charge (optional)
            </p>
            <Chips
              multiple
              name='pricing'
              legend='How you charge (optional)'
              options={PRICING}
              value={answers.pricing}
              onChange={(value) => update('pricing', value)}
            />
          </>
        );
      case 8:
        return (
          <>
            <label className='block max-w-[560px]'>
              <span className={fieldLabel}>Where you’re based</span>
              <input
                required
                maxLength={LIMITS.based}
                autoComplete='address-level2'
                placeholder='City, country'
                value={answers.based}
                onChange={(e) => update('based', e.target.value)}
                className={textInput}
              />
            </label>
            <p aria-hidden className={`${fieldLabel} mt-9 mb-3`}>
              Who you can work with
            </p>
            <Chips
              name='reach'
              legend='Who you can work with'
              options={REACH}
              required
              value={answers.reach}
              onChange={(value) => update('reach', value)}
            />
          </>
        );
      default:
        return (
          <>
            <Chips
              multiple
              name='wants'
              legend={screen.title}
              options={WANTS}
              value={answers.wants}
              onChange={(value) => update('wants', value)}
            />
            <label className='mt-8 block'>
              <span className={fieldLabel}>Anything else I should know? (optional)</span>
              <textarea
                maxLength={LIMITS.notes}
                rows={3}
                value={answers.notes}
                onChange={(e) => update('notes', e.target.value)}
                className={`${textArea} min-h-[100px]`}
              />
            </label>
          </>
        );
    }
  };

  return (
    <div className='flex flex-1 flex-col'>
      <div className='flex-1 px-5 pt-[clamp(32px,8svh,96px)] pb-10 md:px-10'>
        <div className='mx-auto max-w-[820px]'>
          <AnimatePresence mode='wait' initial={false} custom={direction}>
            <motion.form
              key={step}
              ref={attachForm}
              id='icp-form'
              onSubmit={next}
              onKeyDown={onKeyDown}
              custom={direction}
              initial={{ opacity: 0, y: 24 * direction }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 * direction, transition: { duration: 0.2 } }}
              transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            >
              <p className='font-mono text-[13px] tracking-[0.08em] text-accent-text'>
                {String(step + 1).padStart(2, '0')} / {String(SCREENS.length).padStart(2, '0')}
              </p>
              <h2
                ref={heading}
                tabIndex={-1}
                className='mt-4 font-display text-[clamp(32px,4vw,56px)] leading-[1.08] tracking-[-0.02em] outline-none'
              >
                {screen.title}
              </h2>
              {screen.hint && (
                <p className='mt-4 max-w-[620px] text-[18px] leading-[1.55] text-muted'>
                  {screen.hint}
                </p>
              )}
              <div className='mt-9'>{body()}</div>
              <AnimatePresence initial={false}>
                {problem && (
                  <motion.p
                    key='problem'
                    role='alert'
                    className='mt-6 text-[17px] leading-[1.55]'
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    {problem}
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.form>
          </AnimatePresence>
          {/* The honeypot: a field people never see. */}
          <div aria-hidden className='absolute -left-[9999px] h-px w-px overflow-hidden'>
            <label>
              Leave this empty
              <input ref={gotcha} name='_gotcha' tabIndex={-1} autoComplete='off' />
            </label>
          </div>
        </div>
      </div>

      <div className='sticky bottom-0 border-t border-line bg-paper/90 px-5 py-4 backdrop-blur-md md:px-10'>
        <div className='mx-auto flex max-w-[820px] items-center justify-between gap-4'>
          {step > 0 ? (
            <button type='button' onClick={() => go(step - 1)} className={quietButton}>
              Back
            </button>
          ) : (
            <Link href='/' className={quietButton}>
              Who’s Temi?
            </Link>
          )}
          <div className='flex items-center gap-5'>
            <span className='hidden font-mono text-[12px] text-muted md:inline'>
              {screen.multiline ? '⌘ + Enter' : 'Enter ↵'}
            </span>
            <button type='submit' form='icp-form' className={primaryButton}>
              {step === last ? 'Find my ideal clients' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

