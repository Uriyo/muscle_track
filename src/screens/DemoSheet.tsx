// Development only (#/dev/demos): every form demo at its start and end pose, for checking the drawings.
import { FormFigure } from '../components/FormDemo'
import { DEMOS } from '../data/demos'
import { BUILTIN_EXERCISES } from '../data/exercises'

export default function DemoSheet() {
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
