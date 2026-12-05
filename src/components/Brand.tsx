export function Spark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <path d="M24 4v40M4 24h40M10 10l28 28m0-28L10 38" />
    </g>
  </svg>
}
