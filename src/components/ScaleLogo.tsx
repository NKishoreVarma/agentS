'use client';

import { useEffect, useRef, type CSSProperties } from 'react';

declare global {
  interface Window {
    ScaleAgent?: {
      mood: (mood: string, durationMs?: number) => void;
      moods: string[];
    };
  }
}

export function triggerLogoMood(mood: string, durationMs = 1800) {
  if (typeof window !== 'undefined' && window.ScaleAgent?.mood) {
    window.ScaleAgent.mood(mood, durationMs);
  }
}

/**
 * Client-only host wrapper for the interactive `<scale-logo>` web component.
 * Reserves exact dimensions during SSR so there is zero layout shift and zero
 * React hydration mismatch with the custom element's shadow DOM.
 */
export function ScaleLogo({
  size = 44,
  className = '',
  tile = 'transparent',
  accent = '#38bdf8',
  mic = '#fdba74',
}: {
  size?: number;
  className?: string;
  tile?: string;
  accent?: string;
  mic?: string;
}) {
  const hostRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    let cancelled = false;

    const mount = () => {
      if (cancelled || !container.isConnected) return;
      if (container.querySelector('scale-logo')) return;
      const el = document.createElement('scale-logo');
      el.setAttribute('aria-label', 'Scale Agent');
      el.style.setProperty('--sa-size', `${size}px`);
      el.style.setProperty('--sa-tile', tile);
      el.style.setProperty('--sa-accent', accent);
      el.style.setProperty('--sa-mic', mic);
      container.appendChild(el);
    };

    if (window.customElements?.get('scale-logo')) {
      mount();
    } else {
      window.customElements?.whenDefined('scale-logo').then(mount);
    }

    return () => {
      cancelled = true;
      const existing = container.querySelector('scale-logo');
      if (existing) existing.remove();
    };
  }, [size, tile, accent, mic]);

  // Keep CSS custom properties live if size/theme updates after mount
  useEffect(() => {
    const el = hostRef.current?.querySelector('scale-logo') as HTMLElement | null;
    if (!el) return;
    el.style.setProperty('--sa-size', `${size}px`);
    el.style.setProperty('--sa-tile', tile);
    el.style.setProperty('--sa-accent', accent);
    el.style.setProperty('--sa-mic', mic);
  }, [size, tile, accent, mic]);

  const boxStyle: CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
  };

  return (
    <span
      ref={hostRef}
      style={boxStyle}
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
    />
  );
}
