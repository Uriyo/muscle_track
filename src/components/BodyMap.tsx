import { useState } from 'react'
import { BACK, FRONT, MIRROR, VIEWBOX, type BodyPartKey, type BodyShape } from '../data/bodyMap'
import { formatSetCount } from '../lib/format'
import { HEAT_LABELS, type HeatLevel, type PartHeat } from '../lib/heat'
import { TrainPart } from './TrainPart'

interface Props {
  heat: Map<BodyPartKey, PartHeat>
  /** "this week" or "a week, on average" */
  period: string
}

const LEVELS: HeatLevel[] = [0, 1, 2, 3, 4]

export function BodyMap({ heat, period }: Props) {
  const [selected, setSelected] = useState<BodyPartKey | null>(null)
  const sel = selected ? heat.get(selected) : undefined
  const toggle = (part: BodyPartKey) => setSelected((s) => (s === part ? null : part))

  return (
    <section className="body-map" aria-label="Body heat map">
      <BodyFigures heat={heat} selected={selected} onSelect={toggle} period={period} />

      <ul className="heat-legend" aria-label="Legend">
        {LEVELS.map((l) => (
          <li key={l}>
            <span className={`heat-swatch heat-${l}`} aria-hidden="true" />
            {HEAT_LABELS[l]}
          </li>
        ))}
      </ul>

      <div className="body-readout" aria-live="polite">
        {sel ? (
          <>
            <p className="body-readout-title">
              {sel.name}
              <span className={`heat-swatch heat-${sel.level}`} aria-hidden="true" />
              <span className="body-readout-level">{HEAT_LABELS[sel.level]}</span>
            </p>
            <p className="body-readout-line">
              <span className="num">{formatSetCount(sel.sets)}</span> {sel.sets === 1 ? 'set' : 'sets'} {period}. On
              target is about <span className="num">{formatSetCount(Math.round(sel.target * 10) / 10)}</span> a week for
              this part.
            </p>
            <p className="body-readout-hint">{sel.hint}</p>
            <TrainPart part={sel.part} name={sel.name} />
          </>
        ) : (
          <p className="body-readout-line">Tap a muscle to see its sets and the exercises that train it.</p>
        )}
      </div>
    </section>
  )
}

/** Front and back figures. Without `onSelect` they're a static picture (the Home glance). */
export function BodyFigures({
  heat,
  period,
  selected = null,
  onSelect,
}: {
  heat: Map<BodyPartKey, PartHeat>
  period: string
  selected?: BodyPartKey | null
  onSelect?: (part: BodyPartKey) => void
}) {
  return (
    <div className="body-figures">
      <Figure title="Front" shapes={FRONT} heat={heat} selected={selected} onSelect={onSelect} period={period} />
      <Figure title="Back" shapes={BACK} heat={heat} selected={selected} onSelect={onSelect} period={period} />
    </div>
  )
}

interface FigureProps {
  title: string
  shapes: BodyShape[]
  heat: Map<BodyPartKey, PartHeat>
  selected: BodyPartKey | null
  onSelect?: (part: BodyPartKey) => void
  period: string
}

function Figure({ title, shapes, heat, selected, onSelect, period }: FigureProps) {
  // One keyboard stop per part per view, on its first shape.
  const focusable = new Set<BodyShape>()
  const seen = new Set<BodyPartKey>()
  for (const s of shapes) {
    if (s.part && !seen.has(s.part)) {
      seen.add(s.part)
      focusable.add(s)
    }
  }

  const draw = (s: BodyShape, i: number, transform?: string) => {
    const key = `${i}${transform ? 'm' : ''}`
    if (!s.part) return <path key={key} d={s.d} transform={transform} className="body-base" />
    const h = heat.get(s.part)
    const part = s.part
    if (!onSelect) return <path key={key} d={s.d} transform={transform} className={`body-part static heat-${h?.level ?? 0}`} />
    const tabbable = !transform && focusable.has(s)
    return (
      <path
        key={key}
        d={s.d}
        transform={transform}
        className={`body-part heat-${h?.level ?? 0}`}
        onClick={() => onSelect(part)}
        tabIndex={tabbable ? 0 : undefined}
        role={tabbable ? 'button' : undefined}
        aria-label={tabbable && h ? `${h.name}: ${formatSetCount(h.sets)} sets ${period}, ${HEAT_LABELS[h.level]}` : undefined}
        aria-pressed={tabbable ? selected === part : undefined}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelect(part)
          }
        }}
      />
    )
  }

  const outline = shapes
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.part && s.part === selected)

  return (
    <figure className="body-figure">
      <figcaption>{title}</figcaption>
      <svg viewBox={VIEWBOX} role={onSelect ? 'group' : undefined} aria-label={onSelect ? `${title} view` : undefined} aria-hidden={onSelect ? undefined : true}>
        {shapes.flatMap((s, i) => (s.mirror ? [draw(s, i), draw(s, i, MIRROR)] : [draw(s, i)]))}
        {outline.flatMap(({ s, i }) =>
          [undefined, ...(s.mirror ? [MIRROR] : [])].map((t) => (
            <path key={`o${i}${t ? 'm' : ''}`} d={s.d} transform={t} className="body-outline" />
          )),
        )}
      </svg>
    </figure>
  )
}
