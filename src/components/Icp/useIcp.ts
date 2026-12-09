'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '~~/lib/analytics';
import { EMPTY_ICP, type IcpAnswers } from '~~/lib/icp';

// The ICP finder's state, on the same lines as the Mariposa intake's
// (Mariposa/Intake/useIntake): answers and a finished read are kept in
// sessionStorage, so a reload picks up where the visitor was. The read can
// be copied, or emailed to the visitor (netlify/functions/icp-email.mts) with
// the token the function signed it with.

export type Phase = 'questions' | 'thinking' | 'result' | 'failed';
// busy: today's cap is reached. unavailable/failed: nothing was written.
// declined/cut: the stream started, so the function has emailed Temi.
export type Failure = 'busy' | 'unavailable' | 'failed' | 'declined' | 'cut';
export type CopyStatus = 'idle' | 'sending' | 'sent' | 'failed' | 'expired';

const STORAGE_KEY = 'icp-finder';

type Saved = {
  step: number;
  answers: IcpAnswers;
  phase: Phase;
  read: string;
  failure: Failure | null;
  token: string;
  email: string;
  copyStatus: CopyStatus;
  joined: boolean;
};

const load = (): Partial<Saved> | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Saved>) : null;
  } catch {
    return null;
  }
};

const save = (saved: Saved) => {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {}
};

export const useIcp = () => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<IcpAnswers>(EMPTY_ICP);
  const [phase, setPhase] = useState<Phase>('questions');
  const [read, setRead] = useState('');
  const [failure, setFailure] = useState<Failure | null>(null);
  // The signature on the finished read, which lets it be emailed.
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  const [joined, setJoined] = useState(false);
  const [restored, setRestored] = useState(false);
  // Counts requests, so each one starts its animation afresh.
  const [attempt, setAttempt] = useState(0);
  const request = useRef<AbortController | null>(null);

  // Restored a frame after mount, so the server's render and the first client
  // render agree. A reload in the middle of a read goes back to the last
  // question, since that stream is gone.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const saved = load();
      if (saved?.answers) {
        setAnswers({ ...EMPTY_ICP, ...saved.answers });
        setStep(saved.step ?? 0);
        if (saved.phase === 'result' || saved.phase === 'failed') {
          setPhase(saved.phase);
          setRead(saved.read ?? '');
          setFailure(saved.failure ?? null);
          setToken(saved.token ?? '');
          setEmail(saved.email ?? '');
          setCopyStatus(saved.copyStatus === 'sent' ? 'sent' : 'idle');
          setJoined(saved.joined ?? false);
        }
      }
      setRestored(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!restored || phase === 'thinking') return;
    save({ step, answers, phase, read, failure, token, email, copyStatus, joined });
  }, [restored, step, answers, phase, read, failure, token, email, copyStatus, joined]);

  // Each screen seen, for the drop-off funnel in PostHog: only its number.
  useEffect(() => {
    if (restored && phase === 'questions') track('icp_step', { step: step + 1 });
  }, [restored, phase, step]);

  useEffect(() => () => request.current?.abort(), []);

  const update = useCallback(
    <K extends keyof IcpAnswers>(field: K, value: IcpAnswers[K]) =>
      setAnswers((current) => ({ ...current, [field]: value })),
    []
  );

  const submit = useCallback(
    async (gotcha: string) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setAttempt((n) => n + 1);
      setPhase('thinking');
      setRead('');
      setFailure(null);
      setToken('');
      setCopyStatus('idle');
      setJoined(false);
      track('icp_submitted', { craft: answers.craft, price: answers.price });

      const fail = (kind: Failure) => {
        setFailure(kind);
        setPhase('failed');
        track('icp_failed');
      };

      let res: Response;
      try {
        res = await fetch('/api/icp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...answers, _gotcha: gotcha }),
          signal: controller.signal,
        });
      } catch {
        if (!controller.signal.aborted) fail('failed');
        return;
      }
      if (!res.ok || !res.body) {
        fail(res.status === 429 ? 'busy' : res.status === 503 ? 'unavailable' : 'failed');
        return;
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      let text = '';
      let ended: 'done' | Failure | null = null;
      try {
        while (!ended) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.trim()) continue;
            const event = JSON.parse(line) as { t: string; v?: string };
            if (event.t === 'text' && event.v) {
              text += event.v;
              setRead(text);
            } else if (event.t === 'done') {
              ended = 'done';
              setToken(event.v ?? '');
            } else if (event.t === 'error') {
              ended = event.v === 'declined' ? 'declined' : 'cut';
            }
          }
        }
      } catch {
        if (controller.signal.aborted) return;
        ended = 'cut';
      }

      if (ended === 'done') {
        setPhase('result');
        track('icp_shown');
      } else {
        // A read that stopped partway is still worth showing, with a note.
        fail(text ? 'cut' : ended && ended !== 'cut' ? ended : 'failed');
      }
    },
    [answers]
  );

  // Sends the read to the visitor, and puts them on the list only if they
  // ticked the box.
  const sendCopy = useCallback(
    async (address: string, consent: boolean, gotcha: string) => {
      setEmail(address);
      setCopyStatus('sending');
      const res = await fetch('/api/icp/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: address,
          consent,
          name: answers.name,
          read,
          token,
          _gotcha: gotcha,
        }),
      }).catch(() => null);
      if (res?.ok) {
        const result = (await res.json().catch(() => ({}))) as { joined?: boolean };
        setJoined(Boolean(result.joined));
        setCopyStatus('sent');
        track('icp_emailed');
        if (result.joined) track('icp_list_joined');
      } else {
        setCopyStatus(res?.status === 403 || res?.status === 429 ? 'expired' : 'failed');
      }
    },
    [answers.name, read, token]
  );

  // Back to the questions with the answers kept, for a change and a new read.
  const edit = useCallback(() => {
    request.current?.abort();
    setPhase('questions');
  }, []);

  return {
    attempt,
    step,
    setStep,
    answers,
    update,
    phase,
    read,
    failure,
    submit,
    edit,
    token,
    email,
    copyStatus,
    setCopyStatus,
    joined,
    sendCopy,
  };
};

export type Icp = ReturnType<typeof useIcp>;
