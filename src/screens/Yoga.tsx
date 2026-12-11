import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { FlowCover } from '../components/Cover'
import { PoseSheet, PoseThumb } from '../components/Pose'
import { Sheet } from '../components/Sheet'
import { CARDIO_NAME } from '../data/cardio'
import {
  BUILTIN_FLOWS,
  FLOW_NAME_MAX,
  FLOW_STEPS_MAX,
  FLOW_STYLES,
  POSE_BY_ID,
  POSE_CATEGORIES,
  STEP_SEC_MAX,
  STEP_SEC_MIN,
  YOGA_POSES,
  flowMinutes,
  flowSeconds,
  type FlowStep,
  type YogaFlow,
  type YogaPose,
} from '../data/yoga'
import { useToast } from '../hooks/useToast'
import { copyOf, deleteFlow, saveFlow, useFlow, useFlows, type FlowDraft } from '../lib/yogaFlows'
import { formatSec } from '../lib/yogaText'

const poseCount = (f: Pick<YogaFlow, 'steps'>) => new Set(f.steps.map((s) => s.pose)).size
const flowMeta = (f: YogaFlow) => `${flowMinutes(f)} min, ${poseCount(f)} ${poseCount(f) === 1 ? 'pose' : 'poses'}, ${CARDIO_NAME[f.style].toLowerCase()}`

function FlowRow({ flow }: { flow: YogaFlow }) {
  return (
    <li>
      <Link to={`/yoga/flow/${flow.id}`} className="lib-row flow-row">
        <FlowCover flow={flow} size="md" />
        <span className="lib-text">
          <span className="lib-name">{flow.name}</span>
          <span className="lib-meta">{flowMeta(flow)}</span>
        </span>
      </Link>
    </li>
  )
}

const matches = (p: YogaPose, q: string) => !q || p.name.toLowerCase().includes(q) || p.sanskrit.toLowerCase().includes(q)

/** Library → Yoga: flows (yours and ready-made), then every pose with how to do it. */
export function YogaLibrary() {
  const flows = useFlows()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<YogaPose | null>(null)
  const q = query.trim().toLowerCase()

  return (
    <div className="yoga-lib">
      {!q && (
        <>
          {flows && flows.mine.length > 0 && (
            <section aria-labelledby="my-flows">
              <h2 className="group-title" id="my-flows">
                Your flows
              </h2>
              <ul className="flow-list">
                {flows.mine.map((f) => (
                  <FlowRow key={f.id} flow={f} />
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="flows">
            <h2 className="group-title" id="flows">
              Flows
            </h2>
            <p className="lib-note">Press Start and follow along: each pose is shown and timed, and the session is saved to Body → Yoga.</p>
            <ul className="flow-list">
              {BUILTIN_FLOWS.map((f) => (
                <FlowRow key={f.id} flow={f} />
              ))}
            </ul>
            <Link to="/yoga/new" className="secondary-btn block make-flow">
              Make your own flow
            </Link>
          </section>
        </>
      )}

      <section aria-labelledby="poses">
        <h2 className="group-title" id="poses">
          Poses
        </h2>
        <input className="search" type="search" placeholder="Search poses (English or Sanskrit)" value={query} onChange={(e) => setQuery(e.target.value)} />
        {POSE_CATEGORIES.map((c) => {
          const list = YOGA_POSES.filter((p) => p.category === c.id && matches(p, q))
          if (!list.length) return null
          return (
            <div key={c.id}>
              <h3 className="pose-group-title">{c.name}</h3>
              <ul className="pose-list">
                {list.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pose-row" onClick={() => setOpen(p)}>
                      <PoseThumb poseId={p.id} size={48} />
                      <span className="lib-text">
                        <span className="lib-name">{p.name}</span>
                        <span className="lib-meta">{p.sanskrit}</span>
                      </span>
                      <span className="pose-row-hold">
                        {formatSec(p.holdSec)}
                        {p.sided ? ' each side' : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
        {q && !YOGA_POSES.some((p) => matches(p, q)) && <p className="empty">No pose matches “{query.trim()}”.</p>}
      </section>
      {open && <PoseSheet pose={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function Back({ to }: { to: string }) {
  return (
    <Link to={to} className="back-link">
      Back
    </Link>
  )
}

const sideLabel = (s: FlowStep) => (s.side === 'left' ? 'left side' : s.side === 'right' ? 'right side' : '')

/** A flow: what's in it, Start, and (for your own) Edit and Delete. */
export function FlowScreen() {
  const { id } = useParams()
  const flow = useFlow(id)
  const navigate = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState<YogaPose | null>(null)

  if (flow === undefined) return <div className="screen-pad" />
  if (flow === null)
    return (
      <div className="screen-pad">
        <Back to="/library?tab=yoga" />
        <p className="empty">This flow isn’t here any more.</p>
      </div>
    )

  const remove = async () => {
    if (!window.confirm(`Delete “${flow.name}”? Yoga sessions you logged from it stay.`)) return
    await deleteFlow(flow.id)
    toast({ text: 'Flow deleted' })
    navigate('/library?tab=yoga', { replace: true })
  }

  return (
    <div className="screen-pad flow-screen">
      <Back to="/library?tab=yoga" />
      <header className="flow-head">
        <FlowCover flow={flow} size="lg" />
        <div className="flow-head-text">
          <h1 className="screen-title">{flow.name}</h1>
          {flow.blurb && <p className="flow-blurb">{flow.blurb}</p>}
          <p className="lib-meta">{flowMeta(flow)}</p>
        </div>
      </header>
      <div className="flow-actions">
        <Link to={`/yoga/play/${flow.id}`} className="primary-btn block">
          Start
        </Link>
        {flow.custom ? (
          <div className="flow-actions-row">
            <Link to={`/yoga/flow/${flow.id}/edit`} className="secondary-btn">
              Edit
            </Link>
            <button type="button" className="text-btn danger" onClick={() => void remove()}>
              Delete
            </button>
          </div>
        ) : (
          <Link to={`/yoga/new?from=${flow.id}`} className="secondary-btn block">
            Make my own version
          </Link>
        )}
      </div>
      <h2 className="group-title">
        {flow.steps.length} {flow.steps.length === 1 ? 'step' : 'steps'}, {formatSec(flowSeconds(flow))}
      </h2>
      <ol className="flow-steps">
        {flow.steps.map((s, i) => {
          const pose = POSE_BY_ID.get(s.pose)
          if (!pose) return null
          return (
            <li key={i}>
              <button type="button" className="pose-row" onClick={() => setOpen(pose)}>
                <PoseThumb poseId={s.pose} side={s.side} size={44} />
                <span className="lib-text">
                  <span className="lib-name">{pose.name}</span>
                  {s.side && <span className="lib-meta">{sideLabel(s).replace(/^./, (c) => c.toUpperCase())}</span>}
                </span>
                <span className="pose-row-hold">{formatSec(s.sec)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {open && <PoseSheet pose={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

// ---------- Making your own ----------

/** Nudges a hold by 5 s (15 s past a minute). */
const nudge = (sec: number, dir: 1 | -1) => {
  const step = sec > 60 || (sec === 60 && dir > 0) ? 15 : 5
  return Math.min(STEP_SEC_MAX, Math.max(STEP_SEC_MIN, sec + dir * step))
}

/** New flow (optionally a copy of another: ?from=id) or editing one of yours (/yoga/flow/:id/edit). */
export function FlowEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const from = useFlow(id ?? params.get('from') ?? undefined)
  if (from === undefined && (id || params.get('from'))) return <div className="screen-pad" />
  const editing = id && from?.custom ? from : undefined
  if (id && !editing)
    return (
      <div className="screen-pad">
        <Back to="/library?tab=yoga" />
        <p className="empty">Only your own flows can be edited. Open the flow and tap Make my own version.</p>
      </div>
    )
  const initial: FlowDraft = editing
    ? { name: editing.name, style: editing.style, steps: editing.steps.map((s) => ({ ...s })) }
    : from
      ? copyOf(from)
      : { name: '', style: 'yoga', steps: [] }
  return <Editor key={editing?.id ?? from?.id ?? 'new'} initial={initial} flowId={editing?.id} />
}

function Editor({ initial, flowId }: { initial: FlowDraft; flowId?: string }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [name, setName] = useState(initial.name)
  const [style, setStyle] = useState(initial.style)
  const [steps, setSteps] = useState<FlowStep[]>(initial.steps)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const total = steps.reduce((n, s) => n + s.sec, 0)

  const update = (i: number, s: FlowStep) => setSteps((list) => list.map((x, j) => (j === i ? s : x)))
  const move = (i: number, d: -1 | 1) =>
    setSteps((list) => {
      const next = [...list]
      ;[next[i], next[i + d]] = [next[i + d], next[i]]
      return next
    })
  const add = (p: YogaPose) =>
    setSteps((list) => {
      const more: FlowStep[] = p.sided
        ? [
            { pose: p.id, sec: p.holdSec, side: 'right' },
            { pose: p.id, sec: p.holdSec, side: 'left' },
          ]
        : [{ pose: p.id, sec: p.holdSec }]
      return [...list, ...more].slice(0, FLOW_STEPS_MAX)
    })

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      const saved = await saveFlow({ name, style, steps }, flowId)
      toast({ text: flowId ? 'Flow saved' : 'Flow created' })
      navigate(`/yoga/flow/${saved}`, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <div className="screen-pad flow-editor">
      <Back to={flowId ? `/yoga/flow/${flowId}` : '/library?tab=yoga'} />
      <h1 className="screen-title">{flowId ? 'Edit flow' : 'New flow'}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label className="sheet-field">
          <span>Name</span>
          <input className="text-input" value={name} maxLength={FLOW_NAME_MAX} placeholder="e.g. Evening stretch" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="sheet-field">
          <span>Saved to Body → Yoga as</span>
          <select className="text-input" value={style} onChange={(e) => setStyle(e.target.value)}>
            {FLOW_STYLES.map((s) => (
              <option key={s} value={s}>
                {CARDIO_NAME[s]}
              </option>
            ))}
          </select>
        </label>

        <h2 className="group-title">
          {steps.length ? `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, ${formatSec(total)}` : 'No poses yet'}
        </h2>
        {steps.length > 0 && (
          <ol className="flow-steps editing">
            {steps.map((s, i) => {
              const pose = POSE_BY_ID.get(s.pose)
              if (!pose) return null
              const label = `${pose.name}${s.side ? `, ${sideLabel(s)}` : ''}`
              return (
                <li key={i} className="edit-step">
                  <PoseThumb poseId={s.pose} side={s.side} size={44} />
                  <span className="lib-name step-name">
                    {pose.name}
                    {s.side && <span className="step-side">, {sideLabel(s)}</span>}
                  </span>
                  <span className="step-time" role="group" aria-label={`Hold for ${label}`}>
                    <button type="button" className="icon-btn small" aria-label={`Shorter hold for ${label}`} disabled={s.sec <= STEP_SEC_MIN} onClick={() => update(i, { ...s, sec: nudge(s.sec, -1) })}>
                      −
                    </button>
                    <span className="num">{formatSec(s.sec)}</span>
                    <button type="button" className="icon-btn small" aria-label={`Longer hold for ${label}`} disabled={s.sec >= STEP_SEC_MAX} onClick={() => update(i, { ...s, sec: nudge(s.sec, 1) })}>
                      +
                    </button>
                  </span>
                  <span className="step-tools">
                    <button type="button" className="icon-btn small" aria-label={`Move ${label} earlier`} disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </button>
                    <button type="button" className="icon-btn small" aria-label={`Move ${label} later`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}>
                      ↓
                    </button>
                    <button type="button" className="icon-btn small" aria-label={`Remove ${label}`} onClick={() => setSteps((list) => list.filter((_, j) => j !== i))}>
                      ×
                    </button>
                  </span>
                </li>
              )
            })}
          </ol>
        )}
        <button type="button" className="secondary-btn block" disabled={steps.length >= FLOW_STEPS_MAX} onClick={() => setPicking(true)}>
          Add a pose
        </button>
        {steps.length >= FLOW_STEPS_MAX && <p className="sheet-footnote">A flow can have up to {FLOW_STEPS_MAX} steps.</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary-btn block save-flow" disabled={busy}>
          {flowId ? 'Save flow' : 'Create flow'}
        </button>
      </form>
      {picking && <PosePicker onPick={add} onClose={() => setPicking(false)} />}
    </div>
  )
}

/** Pick poses to add (stays open so you can add several; one-sided poses add both sides). */
function PosePicker({ onPick, onClose }: { onPick: (p: YogaPose) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const q = query.trim().toLowerCase()
  const list = useMemo(() => YOGA_POSES.filter((p) => matches(p, q)), [q])
  return (
    <Sheet label="Add a pose" onClose={onClose} className="form-sheet picker-sheet">
      <h2 className="sheet-title">Add a pose</h2>
      <input className="search" type="search" placeholder="Search poses" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="pose-list picker">
        {list.map((p) => {
          const n = added.filter((x) => x === p.id).length
          return (
            <li key={p.id}>
              <button
                type="button"
                className="pose-row"
                onClick={() => {
                  onPick(p)
                  setAdded((a) => [...a, p.id])
                }}
              >
                <PoseThumb poseId={p.id} size={40} />
                <span className="lib-text">
                  <span className="lib-name">{p.name}</span>
                  <span className="lib-meta">
                    {formatSec(p.holdSec)}
                    {p.sided ? ', both sides' : ''}
                  </span>
                </span>
                <span className="pose-row-hold">{n ? `Added${n > 1 ? ` ×${n}` : ''}` : 'Add'}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="food-footer">
        <button type="button" className="primary-btn block" onClick={onClose}>
          Done
        </button>
      </div>
    </Sheet>
  )
}
