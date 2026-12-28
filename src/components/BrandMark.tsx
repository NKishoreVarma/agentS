'use client';

import { ScaleLogo } from './ScaleLogo';

/**
 * Interactive animated Scale Agent mascot mark.
 * Renders the custom `<scale-logo>` character cleanly with transparent framing
 * so it blends effortlessly inside frosted glass navbars and headers.
 */
export function BrandLogoTile({
  size = 'md',
}: {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light' | 'dark';
}) {
  const px = size === 'sm' ? 38 : size === 'lg' ? 68 : 46;

  return <ScaleLogo size={px} className="relative z-10" />;
}

export function BrandMark({
  size = 'md',
  tone = 'auto',
  showWordmark = true,
}: {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light' | 'dark';
  showWordmark?: boolean;
}) {
  const px = size === 'sm' ? 42 : size === 'lg' ? 68 : 48;
  const textDims =
    size === 'sm' ? 'text-[15.5px]' : size === 'lg' ? 'text-[24px]' : 'text-[17.5px]';
  const primaryText =
    tone === 'light' ? 'text-[#0b1120]' : tone === 'dark' ? 'text-[#f5f7fb]' : 'text-[var(--text)]';
  const mutedText =
    tone === 'light' ? 'text-[#5b697e]' : tone === 'dark' ? 'text-[#93a2b8]' : 'text-[var(--text-muted)]';

  return (
    <div className="inline-flex items-center gap-2 select-none shrink-0">
      <ScaleLogo size={px} className="relative z-10" />
      {showWordmark ? (
        <span className={`${textDims} leading-none tracking-[-0.03em] whitespace-nowrap`}>
          <span className={`font-bold ${primaryText}`}>Scale</span>
          <span className={`font-medium ${mutedText} ml-[2px]`}>Agent</span>
        </span>
      ) : null}
    </div>
  );
}
