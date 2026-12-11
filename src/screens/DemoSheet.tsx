// Development only: every form demo at its start and end pose, for checking the drawings.
//   #/dev/demos            exercises
//   #/dev/demos?set=yoga   yoga poses: start, the pose, the pose framed, and thumbnails (right and left side)
import { useSearchParams } from 'react-router'
import { DemoFigure, FormFigure } from '../components/FormDemo'
import { DEMOS } from '../data/demos'
import { BUILTIN_EXERCISES } from '../data/exercises'
import { YOGA_POSES } from '../data/yoga'
import { YOGA_DEMOS } from '../data/yogaDemos'

export default function DemoSheet() {
  const [params] = useSearchParams()
  if (params.get('set') === 'yoga') return <YogaSheet />
  return (
    <div className="demo-sheet">
      {BUILTIN_EXERCISES.map((ex) => {
        const demo = DEMOS[ex.id]
        return (
          <figure key={ex.id} className="demo-sheet-item" data-id={ex.id}>
            {demo ? (
              [0, 1].map((t) => (
                <svg key={t} viewBox="0 0 200 200" className="fd-svg">
                  <FormFigure demo={demo} regions={ex.primary} t={t} />
                </svg>
              ))
            ) : (
              <p>No demo</p>
            )}
            <figcaption>{ex.name}</figcaption>
          </figure>
        )
      })}
    </div>
  )
}

function YogaSheet() {
  return (
    <div className="demo-sheet yoga-sheet">
      {YOGA_POSES.map((p) => {
        const demo = YOGA_DEMOS[p.id]
        return (
          <figure key={p.id} className="demo-sheet-item" data-id={p.id}>
            {demo ? (
              <>
                {[0, 1].map((t) => (
                  <svg key={t} viewBox="0 0 200 200" className="fd-svg">
                    <FormFigure demo={demo} regions={p.targets} t={t} />
                  </svg>
                ))}
                <DemoFigure demo={demo} regions={p.targets} className="fd-svg yoga-sheet-framed" />
                <span className="yoga-sheet-thumbs">
                  <span className="ex-thumb" style={{ width: 52, height: 52 }}>
                    <DemoFigure demo={demo} regions={p.targets} square minimal />
                  </span>
                  {p.sided && (
                    <span className="ex-thumb" style={{ width: 52, height: 52 }}>
                      <DemoFigure demo={demo} regions={p.targets} square minimal mirrored />
                    </span>
                  )}
                </span>
              </>
            ) : (
              <p>No figure</p>
            )}
            <figcaption>
              {p.name} ({demo?.view ?? '?'})
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}
