'use client';

/**
 * Full-bleed textured cosmic prism atmosphere shared across Scale Agent.
 * Renders at z-0 inside an isolated parent container so it sits cleanly ABOVE
 * the document background and visibly shines through frosted glass surfaces.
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

  const imgOpacity =
    intensity === 'hero'
      ? 'opacity-[0.95] prism-img-light-hero'
      : intensity === 'login'
        ? 'opacity-[0.88] prism-img-light-app'
        : 'opacity-[0.78] prism-img-light-app';

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[var(--bg)]"
      aria-hidden="true"
    >
      {/* Portrait textured prism for phones */}
      <img
        src="/images/cosmic-prism-mobile.jpg"
        alt=""
        className={`md:hidden absolute inset-0 h-full w-full object-cover object-center scale-[1.03] transition-opacity duration-500 ${imgOpacity}`}
      />

      {/* Landscape textured prism for tablets & desktop */}
      <img
        src="/images/cosmic-prism-desktop.jpg"
        alt=""
        className={`hidden md:block absolute inset-0 h-full w-full object-cover object-center scale-[1.03] transition-opacity duration-500 ${imgOpacity}`}
      />

      {/* Theme-calibrated atmospheric scrim so content contrast stays effortless */}
      <div className={`prism-scrim-dark absolute inset-0 ${darkScrim}`} />
      <div className="prism-scrim-light absolute inset-0" />

      {/* Subtle vertical edge depth */}
      <div
        className="prism-edge-glow absolute inset-0"
        style={{
          background:
            intensity === 'hero'
              ? 'linear-gradient(180deg, rgba(5,8,15,0.28) 0%, transparent 22%, transparent 74%, rgba(5,8,15,0.72) 100%)'
              : 'linear-gradient(180deg, rgba(5,8,15,0.18) 0%, transparent 28%, rgba(5,8,15,0.45) 100%)',
        }}
      />

      {/* Tactile fine analog film grain overlay */}
      <div className="prism-grain absolute inset-0" />
    </div>
  );
}
