'use client';

import { motion } from 'framer-motion';
import { type ReactNode, useId, useState } from 'react';
import { Plus } from '../icons';

// One question that opens and closes with an eased height, the motion from the
// old FaqAccordion (height 0 to auto, then the words fade in). Unlike that one,
// the answer stays in the HTML while closed (hidden with `inert`), so search
// engines still read every answer, as they did with the <details> it replaces.

const EASE = [0.2, 0.8, 0.2, 1] as const; // --ease-soft

export const AccordionItem = ({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className='border-t border-line'>
      <h3>
        <button
          type='button'
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className='flex w-full cursor-pointer items-center justify-between gap-6 py-7 text-left md:py-9'
        >
          <span className='font-display text-[clamp(22px,2vw,30px)] leading-[1.25]'>
            {question}
          </span>
          <Plus
            size={22}
            className={`shrink-0 text-muted transition-transform duration-500 ease-soft ${
              open ? 'rotate-45' : ''
            }`}
          />
        </button>
      </h3>
      <motion.div
        id={id}
        role='region'
        aria-label={question}
        inert={!open}
        initial={false}
        animate={open ? 'open' : 'closed'}
        variants={{
          open: {
            height: 'auto',
            opacity: 1,
            transition: {
              height: { duration: 0.5, ease: EASE },
              opacity: { duration: 0.35, delay: 0.12, ease: EASE },
            },
          },
          closed: {
            height: 0,
            opacity: 0,
            transition: {
              height: { duration: 0.45, ease: EASE },
              opacity: { duration: 0.2, ease: EASE },
            },
          },
        }}
        className='overflow-hidden'
      >
        {children}
      </motion.div>
    </div>
  );
};
