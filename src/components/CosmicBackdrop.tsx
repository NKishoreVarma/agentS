'use client';

/**
 * Dual-world full-bleed textured atmosphere shared across Scale Agent:
 * - Dark mode: Cosmic Obsidian Prism starburst + tactile analog film grain
 * - Light mode: Painterly impasto sky & sunlit white clouds + fine paper grain
 *
 * Uses CSS-driven theme visibility so switching Sun/Moon cross-fades smoothly
 * with zero flash or layout shift.
 */
export function CosmicBackdrop({
  intensity = 'app',
}: {
  intensity?: 'hero' | 'login' | 'app';
}) {
  const darkScrim =
    intensity === 'hero'
      ? 'bg-[radial-gradient(circle_at_60%_42%,rgba(5,8,15,0.06)_0%,rgba(5,8,15,0.44)_64%,rgba(5,8,15,0.78)_100%)]'
      : intensity === 'login'
        ? 'bg-[radial-gradient(circle_at_52%_48%,rgba(5,8,15,0.14)_0%,rgba(5,8,15,0.52)_68%,rgba(5,8,15,0.82)_100%)]'
        : 'bg-[radial-gradient(circle_at_58%_32%,rgba(5,8,15,0.28)_0%,rgba(5,8,15,0.62)_68%,rgba(5,8,15,0.84)_100%)]';

  const darkOpacity =
    intensity === 'hero'
      ? 'opacity-[0.95]'
      : intensity === 'login'
        ? 'opacity-[0.88]'
        : 'opacity-[0.78]';

  const lightScrim =
    intensity === 'hero'
      ? 'bg-[linear-gradient(108deg,rgba(249,251,254,0.82)_0%,rgba(247,250,253,0.56)_44%,rgba(232,243,252,0.16)_78%,rgba(218,236,249,0.24)_100%)]'
      : intensity === 'login'
        ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(249,252,255,0.34)_0%,rgba(236,245,252,0.56)_68%,rgba(222,237,248,0.72)_100%)]'
        : 'bg-[linear-gradient(135deg,rgba(249,251,254,0.72)_0%,rgba(243,248,253,0.58)_55%,rgba(225,239,250,0.42)_100%)]';

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[var(--bg)]"
      aria-hidden="true"
    >
      {/* ---- DARK WORLD: Cosmic Obsidian Prism ---- */}
      <div className="backdrop-dark absolute inset-0 transition-opacity duration-500">
        <img
          src="/images/cosmic-prism-mobile.jpg"
          alt=""
          className={`md:hidden absolute inset-0 h-full w-full object-cover object-center scale-[1.03] ${darkOpacity}`}
        />
        <img
          src="/images/cosmic-prism-desktop.jpg"
          alt=""
          className={`hidden md:block absolute inset-0 h-full w-full object-cover object-center scale-[1.03] ${darkOpacity}`}
        />
        <div className={`absolute inset-0 ${darkScrim}`} />
        <div
          className="absolute inset-0"
          style={{
            background:
              intensity === 'hero'
                ? 'linear-gradient(180deg, rgba(5,8,15,0.28) 0%, transparent 22%, transparent 74%, rgba(5,8,15,0.72) 100%)'
                : 'linear-gradient(180deg, rgba(5,8,15,0.18) 0%, transparent 28%, rgba(5,8,15,0.45) 100%)',
          }}
        />
      </div>

      {/* ---- LIGHT WORLD: Painterly Cloud Atlas ---- */}
      <div className="backdrop-light absolute inset-0 transition-opacity duration-500">
        <img
          src="/images/light-sky-mobile.jpg"
          alt=""
          className={`md:hidden absolute inset-0 h-full w-full object-cover object-center scale-[1.02] ${
            intensity === 'hero' ? 'opacity-[0.95]' : 'opacity-[0.82]'
          }`}
        />
        <img
          src="/images/light-sky-desktop.jpg"
          alt=""
          className={`hidden md:block absolute inset-0 h-full w-full object-cover object-center scale-[1.02] ${
            intensity === 'hero' ? 'opacity-[0.96]' : 'opacity-[0.82]'
          }`}
        />
        <div className={`absolute inset-0 ${lightScrim}`} />
        {/* Gentle bottom cloud-mist anchor for serene scroll transitions */}
        <div
          className="absolute inset-0"
          style={{
            background:
              intensity === 'hero'
                ? 'linear-gradient(180deg, rgba(248,251,254,0.32) 0%, transparent 18%, transparent 76%, rgba(242,247,252,0.74) 100%)'
                : 'linear-gradient(180deg, rgba(248,251,254,0.28) 0%, transparent 24%, rgba(240,246,252,0.46) 100%)',
          }}
        />
      </div>

      {/* Tactile fine analog grain (dark film / light cotton paper) */}
      <div className="prism-grain absolute inset-0" />
    </div>
  );
}
