/**
 * Bespoke geometric brand monogram for Scale Agent.
 * Three precision ascending stepped bars on a 32x32 architectural grid —
 * expressing both upward scale and voice signal density. Works crisply
 * from 16px favicon to full header scale in monochrome.
 */
export function BrandLogoTile({
  size = 'md',
  tone = 'auto',
}: {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light' | 'dark';
}) {
  const dim = size === 'sm' ? 'h-8 w-8 rounded-[8px]' : size === 'lg' ? 'h-12 w-12 rounded-[12px]' : 'h-9 w-9 rounded-[9px]';
  const svgDim = size === 'sm' ? 'h-[18px] w-[18px]' : size === 'lg' ? 'h-7 w-7' : 'h-5 w-5';
  const colors =
    tone === 'light'
      ? 'bg-[#0b1120] text-[#f5f7fb]'
      : tone === 'dark'
        ? 'bg-[#f5f7fb] text-[#05080f] shadow-[0_0_20px_rgba(56,189,248,0.28)]'
        : 'bg-[var(--primary)] text-[var(--primary-text)]';

  return (
    <div
      className={`${dim} ${colors} flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={svgDim}
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="3" y="13" width="4.2" height="8" rx="1.1" fill="currentColor" opacity="0.52" />
        <rect x="9.9" y="8.5" width="4.2" height="12.5" rx="1.1" fill="currentColor" opacity="0.82" />
        <rect x="16.8" y="3" width="4.2" height="18" rx="1.1" fill="currentColor" />
        <rect x="16.8" y="3" width="4.2" height="4.2" rx="1.1" fill="#38bdf8" />
      </svg>
    </div>
  );
}

export function BrandMark({
  size = 'md',
  tone = 'auto',
}: {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light' | 'dark';
}) {
  const textDims =
    size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-[22px]' : 'text-[17px]';
  const primaryText =
    tone === 'light' ? 'text-[#0b1120]' : tone === 'dark' ? 'text-[#f5f7fb]' : 'text-[var(--text)]';
  const mutedText =
    tone === 'light' ? 'text-[#5b697e]' : tone === 'dark' ? 'text-[#93a2b8]' : 'text-[var(--text-muted)]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <BrandLogoTile size={size} tone={tone} />
      <span className={`${textDims} leading-none tracking-[-0.03em] whitespace-nowrap`}>
        <span className={`font-bold ${primaryText}`}>Scale</span>
        <span className={`font-medium ${mutedText} ml-[2px]`}>Agent</span>
      </span>
    </div>
  );
}
