'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Pause, Play } from 'lucide-react';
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
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [realDuration, setRealDuration] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setLoading(false);
    setFailed(false);
    setRealDuration(0);
  }, [src]);

  if (!src) {
    return <span className="text-xs text-[var(--text-muted)]">{t.results.noAudio}</span>;
  }

  const formatTime = (sec: number) => {
    if (!sec || !Number.isFinite(sec)) return '0:00';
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
      return;
    }
    setFailed(false);
    setLoading(true);
    el.play()
      .then(() => {
        setLoading(false);
        setPlaying(true);
      })
      .catch(() => {
        setLoading(false);
        setPlaying(false);
        setFailed(true);
      });
  };

  const displaySec = durationSeconds > 0 ? durationSeconds : realDuration;

  return (
    <div className="inline-flex items-center gap-2">
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setRealDuration(Math.round(d));
        }}
        onWaiting={() => setLoading(true)}
        onPlaying={() => {
          setLoading(false);
          setPlaying(true);
        }}
        onEnded={() => {
          setLoading(false);
          setPlaying(false);
        }}
        onPause={() => {
          setLoading(false);
          setPlaying(false);
        }}
        onError={() => {
          setLoading(false);
          setPlaying(false);
          setFailed(true);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? t.results.pause : t.results.play}
        title={failed ? t.results.audioError : undefined}
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--radius-full)] border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          playing
            ? 'bg-[var(--primary)] text-[var(--primary-text)] border-transparent'
            : failed
              ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]'
              : 'bg-[var(--surface-muted)] text-[var(--text)] border-[var(--border)] hover:border-[var(--border-strong)]'
        }`}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : failed ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : playing ? (
          <Pause className="h-3.5 w-3.5" />
        ) : (
          <Play className="h-3.5 w-3.5" />
        )}
        <span className="tabular-nums">
          {loading
            ? t.results.loadingAudio
            : failed
              ? t.results.audioError
              : formatTime(displaySec)}
        </span>
      </button>
    </div>
  );
}
