/** White share of the bar for a white-POV evaluation in centipawns. */
export function evalShare(cp: number | null): number {
  if (cp === null) return 50
  const capped = Math.max(-1000, Math.min(1000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * capped)) - 1)
}

export function formatEval(cp: number | null, mate: number | null = null): string {
  if (mate !== null) return `#${Math.abs(mate)}`
  if (cp === null) return '0.0'
  const value = cp / 100
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}`
}

export function EvalBar({ cp, mate = null }: { cp: number | null; mate?: number | null }) {
  const white = mate !== null ? (mate > 0 ? 100 : 0) : evalShare(cp)
  return (
    <div className="eval-bar" role="img" aria-label="Valutazione">
      <div className="eval-white" style={{ height: `${white}%` }} />
      <span className="eval-label">{formatEval(cp, mate)}</span>
    </div>
  )
}
