// Playlist-style cover art for routines and shortcuts. Each kind has its own gradient;
// none of them reuse the plate status colours (red/yellow/green/blue).

export type CoverKind = 'push' | 'pull' | 'legs' | 'upper' | 'empty' | 'weight' | 'week'

const ART: Record<CoverKind, { from: string; to: string; word: string }> = {
  push: { from: '#b2306a', to: '#e8794a', word: 'Push' },
  pull: { from: '#3a3c9c', to: '#1f93a1', word: 'Pull' },
  legs: { from: '#7d5a10', to: '#5e8a2c', word: 'Legs' },
  upper: { from: '#1b2f6e', to: '#3f86de', word: 'Upper' },
  empty: { from: '#3a3f46', to: '#636b74', word: 'Free' },
  weight: { from: '#1d5865', to: '#3f9a83', word: 'Scale' },
  week: { from: '#4b2a91', to: '#9a62de', word: 'Week' },
}

export function Cover({ kind, size = 'sm' }: { kind: CoverKind; size?: 'sm' | 'md' | 'lg' }) {
  const art = ART[kind]
  return (
    <span className={`cover cover-${size}`} style={{ background: `linear-gradient(135deg, ${art.from}, ${art.to})` }} aria-hidden="true">
      <svg viewBox="0 0 100 100" className="cover-plate">
        <circle cx="78" cy="22" r="30" />
        <circle cx="78" cy="22" r="10" />
      </svg>
      {size !== 'sm' && <span className="cover-word">{art.word}</span>}
    </span>
  )
}

// oxlint-disable-next-line react/only-export-components
export function coverFor(routineId?: string): CoverKind {
  return routineId === 'push' || routineId === 'pull' || routineId === 'legs' || routineId === 'upper' ? routineId : 'empty'
}
