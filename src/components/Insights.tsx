import { useState } from 'react'
import { Link } from 'react-router'
import type { Insight } from '../lib/insights'
import '../styles/insights.css'

function ToneIcon({ tone }: { tone: Insight['tone'] }) {
  return (
    <span className={`insight-icon ${tone}`} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        {tone === 'win' ? (
          // a trophy
          <path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
        ) : tone === 'tip' ? (
          // a light bulb
          <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
        ) : (
          // a spark
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" />
        )}
      </svg>
    </span>
  )
}

const TONE_WORD: Record<Insight['tone'], string> = { win: 'Win', tip: 'Tip', fact: 'Fact' }

export function InsightRow({ insight }: { insight: Insight }) {
  return (
    <li className={`insight ${insight.tone}`}>
      <ToneIcon tone={insight.tone} />
      <div className="insight-text">
        <p className="insight-title">
          <span className="sr-only">{TONE_WORD[insight.tone]}: </span>
          {insight.link ? <Link to={insight.link}>{insight.title}</Link> : insight.title}
        </p>
        <p className="insight-body">{insight.body}</p>
      </div>
    </li>
  )
}

/** A report's insights: the top few, and the rest behind "more". */
export function InsightsCard({ title, top, all, empty }: { title: string; top: Insight[]; all: Insight[]; empty: string }) {
  const [open, setOpen] = useState(false)
  const rest = all.filter((i) => !top.includes(i))
  return (
    <section className="panel insights" aria-labelledby="insights-title">
      <h2 className="panel-title" id="insights-title">
        {title}
      </h2>
      {top.length === 0 ? (
        <p className="insight-empty">{empty}</p>
      ) : (
        <>
          <ul className="insight-list">
            {(open ? [...top, ...rest] : top).map((i) => (
              <InsightRow key={i.id} insight={i} />
            ))}
          </ul>
          {rest.length > 0 && (
            <button type="button" className="text-btn insight-more" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? 'Show fewer' : `${rest.length} more ${rest.length === 1 ? 'insight' : 'insights'}`}
            </button>
          )}
        </>
      )}
    </section>
  )
}
