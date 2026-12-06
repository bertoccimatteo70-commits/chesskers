/** The knight mark used in the header, the favicon and the Android icon. */
export function BrandMark({
  size = 30,
  decorative = false,
}: {
  size?: number
  decorative?: boolean
}) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Chesskers'}
      aria-hidden={decorative ? true : undefined}
    >
      <rect width="64" height="64" rx="6" fill="var(--brand-bg, #1e4433)" />
      <g fill="none" stroke="var(--brand-ink, #eef0e7)" strokeWidth="2.4" strokeLinejoin="round">
        <path d="M21 47c-1-9 3-16 11-22l-7 4-6-4 6-9 8-2 4-4 2 7c8 5 10 16 8 30z" />
        <path d="M17 47h30l4 7H13z" strokeWidth="2.2" />
      </g>
      <circle cx="30" cy="20" r="1.5" fill="var(--brand-ink, #eef0e7)" />
    </svg>
  )
}
