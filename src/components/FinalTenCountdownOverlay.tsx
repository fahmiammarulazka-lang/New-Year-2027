interface FinalTenCountdownOverlayProps {
  secondsLeft: number;
  visible: boolean;
}

/**
 * Full-screen transparent final 10-to-1 countdown overlay.
 * Leaves the underlying cosmic galaxy (stars, nebula, planets) 100% clear and visible
 * while displaying only the dramatic shimmering metallic gold serif numeral.
 */
export function FinalTenCountdownOverlay({
  secondsLeft,
  visible,
}: FinalTenCountdownOverlayProps) {
  if (!visible) return null;

  const clamped = Math.min(10, Math.max(1, Math.round(secondsLeft)));
  const isOne = clamped === 1;

  return (
    <div
      data-testid="final-ten-overlay"
      data-seconds-left={String(clamped)}
      role="timer"
      aria-live="assertive"
      aria-label={`Hitung mundur terakhir ${clamped} detik`}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-transparent select-none"
    >
      {/* Purely transparent stage — only the giant metallic gold serif number floats directly over the galaxy */}
      <span
        key={`final-digit-${clamped}`}
        data-testid="final-ten-digit"
        className={`font-display text-gold-shimmer tabular-nums font-bold leading-none ${
          isOne ? 'animate-final-digit-one' : 'animate-final-digit'
        }`}
        style={{
          fontSize: 'clamp(9.5rem, 34vw, 24rem)',
          letterSpacing: '0.02em',
          textShadow: '0 0 28px rgba(247, 226, 154, 0.28)',
        }}
      >
        {clamped}
      </span>
    </div>
  );
}
