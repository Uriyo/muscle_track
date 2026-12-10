import { useRestTimer } from '../hooks/useRestTimer'
import { formatClock } from '../lib/time'

export function RestTimerBar() {
  const { timer, remaining, justFinished, add, stop } = useRestTimer()

  if (justFinished && !timer) {
    return (
      <div className="rest-bar done" role="status">
        <span className="rest-bar-label">Rest over. Next set.</span>
        <button type="button" className="text-btn" onClick={stop}>
          Dismiss
        </button>
      </div>
    )
  }
  if (!timer) return null

  const progress = timer.total > 0 ? remaining / timer.total : 0
  return (
    <div className="rest-bar" role="timer" aria-label={`Rest: ${formatClock(remaining)} left`}>
      <div className="rest-bar-fill" style={{ transform: `scaleX(${progress})` }} />
      <button type="button" className="rest-bar-btn" onClick={() => add(-15)} aria-label="15 seconds less">
        −15
      </button>
      <span className="rest-bar-time num">{formatClock(remaining)}</span>
      <button type="button" className="rest-bar-btn" onClick={() => add(15)} aria-label="15 seconds more">
        +15
      </button>
      <button type="button" className="rest-bar-btn" onClick={stop}>
        Skip
      </button>
    </div>
  )
}
