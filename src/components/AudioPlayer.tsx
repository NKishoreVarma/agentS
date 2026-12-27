'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useLanguage } from './LanguageProvider';

export function AudioPlayer({
  src,
  durationSeconds = 0,
}: {
  src: string | null;
  durationSeconds?: number;
}) {
  const { t } = useLanguage();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(false);
  }, [src]);

  if (!src) {
    return <span className="text-xs text-[var(--text-muted)]">{t.results.noAudio}</span>;
  }

  const formatTime = (sec: number) => {
    if (!sec) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  return (
    <div className="inline-flex items-center gap-2">
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? t.results.pause : t.results.play}
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-full)] border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          playing
            ? 'bg-[var(--primary)] text-[var(--primary-text)] border-transparent'
            : 'bg-[var(--surface-muted)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
        }`}
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        <span className="tabular-nums">{formatTime(durationSeconds || 3)}</span>
      </button>
    </div>
  );
}
