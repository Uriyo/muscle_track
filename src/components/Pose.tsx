import { POSE_BY_ID, type Side, type YogaPose } from '../data/yoga'
import { YOGA_DEMOS } from '../data/yogaDemos'
import { heldDemo } from '../lib/yogaFigure'
import { areaList, formatSec } from '../lib/yogaText'
import { DemoFigure, FormDemo } from './FormDemo'
import { Sheet } from './Sheet'

/** A small picture of a pose (the left side is the mirror image). */
export function PoseThumb({ poseId, side, size = 44 }: { poseId: string; side?: Side; size?: number }) {
  const demo = YOGA_DEMOS[poseId]
  const pose = POSE_BY_ID.get(poseId)
  return (
    <span className="ex-thumb pose-thumb" style={{ width: size, height: size }} aria-hidden="true">
      {demo ? (
        <DemoFigure demo={heldDemo(demo)} regions={pose?.targets} square minimal mirrored={side === 'left'} />
      ) : (
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="6" r="2.5" />
          <path d="M5 20h14M12 9v6M7 12l5 3 5-3" />
        </svg>
      )}
    </span>
  )
}

const LEVEL: Record<YogaPose['level'], string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }

/** A pose up close: how to get into it (moving figure), how long to hold, the cues, and where you'll feel it. */
export function PoseSheet({ pose, onClose }: { pose: YogaPose; onClose: () => void }) {
  const demo = YOGA_DEMOS[pose.id]
  return (
    <Sheet label={pose.name} onClose={onClose} className="form-sheet pose-sheet">
      <h2 className="sheet-title">{pose.name}</h2>
      <p className="pose-sanskrit">{pose.sanskrit}</p>
      {demo && <FormDemo demo={demo} regions={pose.targets} name={pose.name} />}
      <p className="pose-facts">
        Hold about {formatSec(pose.holdSec)}
        {pose.sided ? ' on each side' : ''}. {LEVEL[pose.level]}.
      </p>
      <ol className="pose-cues">
        {pose.cues.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ol>
      {pose.targets.length > 0 && <p className="pose-area">You’ll feel it in your {areaList(pose.targets).replace(/^./, (c) => c.toLowerCase())}.</p>}
      {pose.caution && <p className="pose-caution">{pose.caution}</p>}
    </Sheet>
  )
}
