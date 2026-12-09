'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { track } from '~~/lib/analytics';
import { Close } from '../icons';
import { Questions, SCREENS } from './Questions';
import { Read } from './Read';
import { useIcp } from './useIcp';

// The ICP finder (/icp): ten questions about someone's work, one per screen,
// then a read on who they should be selling to, written while they wait
// (netlify/functions/icp.mts). Built like the /mariposa/intake page, with the
// same title bar, progress line and wait.

const eyebrow = 'font-mono text-[12px] tracking-[0.1em] text-muted uppercase';
const closeButton =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-tile transition-colors duration-300 hover:bg-tile-2';

export const IcpPage = () => {
  const icp = useIcp();
  const root = useRef<HTMLElement>(null);
  const asking = icp.phase === 'questions';
  const progress = asking ? icp.step / SCREENS.length : 1;

  useEffect(() => {
    track('icp_opened');
    // A frame later, once the saved answers have put the right screen up.
    // Only with a fine pointer, so a phone's keyboard doesn't cover the
    // question.
    const frame = requestAnimationFrame(() => {
      const field = root.current?.querySelector<HTMLElement>(
        'form input:not([tabindex="-1"]), form textarea'
      );
      if (field && matchMedia('(pointer: fine)').matches) field.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <main ref={root} className='bg-paper'>
      <div className='flex min-h-dvh flex-col'>
        <div className='sticky top-0 z-10 bg-paper/90 backdrop-blur-md'>
          <div className='flex items-center justify-between gap-6 px-5 py-4 md:px-10'>
            <h1 className={eyebrow}>
              The ICP finder · {asking ? 'Ten questions' : 'Your ideal clients'}
            </h1>
            <Link href='/' className={closeButton}>
              <Close />
              <span className='sr-only'>Temi Pinheiro, home</span>
            </Link>
          </div>
          <div aria-hidden className='h-0.5 bg-line'>
            <motion.div
              className='h-full origin-left bg-accent-text'
              initial={false}
              animate={{ scaleX: progress }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>
        <div className='flex flex-1 flex-col'>
          {asking ? <Questions icp={icp} /> : <Read key={icp.attempt} icp={icp} />}
        </div>
      </div>
    </main>
  );
};
