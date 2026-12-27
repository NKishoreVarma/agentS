'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const SESSION_KEY = 'scale-agent-intro-played';
const AUTO_DISMISS_MS = 2500;
const EXIT_FADE_MS = 520;

export function triggerIntroReplay() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('scale-agent:replay-intro'));
  }
}

export function IntroAnimation() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    autoTimerRef.current = null;
    exitTimerRef.current = null;
  }, []);

  const dismiss = useCallback(() => {
    if (exitTimerRef.current) return;
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    setLeaving(true);
    exitTimerRef.current = setTimeout(() => {
      setVisible(false);
      setLeaving(false);
      exitTimerRef.current = null;
    }, EXIT_FADE_MS);
  }, []);

  const startIntro = useCallback(() => {
    clearTimers();
    setLeaving(false);
    setPlayKey((k) => k + 1);
    setVisible(true);

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    autoTimerRef.current = setTimeout(dismiss, reduced ? 1200 : AUTO_DISMISS_MS);
  }, [clearTimers, dismiss]);

  useEffect(() => {
    try {
      const seen = sessionStorage.getItem(SESSION_KEY);
      if (!seen) {
        sessionStorage.setItem(SESSION_KEY, '1');
        startIntro();
      }
    } catch {
      startIntro();
    }

    const onReplay = () => startIntro();
    window.addEventListener('scale-agent:replay-intro', onReplay);
    return () => {
      window.removeEventListener('scale-agent:replay-intro', onReplay);
      clearTimers();
    };
  }, [startIntro, clearTimers]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, dismiss]);

  if (!visible) return null;

  return (
    <div
      key={playKey}
      className="ao-overlay ao-play"
      data-leaving={leaving ? 'true' : 'false'}
      role="dialog"
      aria-modal="true"
      aria-label="Agent One introduction"
      onClick={dismiss}
    >
      <div className="ao-ambient" aria-hidden="true" />

      <div className="ao-stage" onClick={(e) => e.stopPropagation()}>
        <div className="ao-lockup">
          <svg
            className="ao-svg"
            viewBox="0 0 100 100"
            role="img"
            aria-label="Agent One logo"
          >
            <circle className="ao-ripple ao-ripple-1" cx="50" cy="66" r="10" />
            <circle className="ao-ripple ao-ripple-2" cx="50" cy="66" r="10" />
            <path className="ao-stroke" pathLength={1} d="M16 86 L50 16 L84 86" />
            <circle className="ao-dot" cx="50" cy="66" r="8" />
          </svg>

          <div className="ao-word">
            <b>Agent</b> <span>One</span>
          </div>
        </div>

        <div className="ao-sub">Scale Agent &middot; AI Voice Operations</div>

        <div className="ao-bar-track" aria-hidden="true">
          <div className="ao-bar-fill" />
        </div>
      </div>

      <button
        type="button"
        className="ao-skip"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
      >
        Skip intro
      </button>
    </div>
  );
}
