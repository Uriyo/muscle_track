import type { Author } from '../lib/feed'

const COLOURS = ['#6b2a7a', '#14526b', '#7a3b12', '#2c3d8f', '#6a1f3a', '#1f5a4a', '#3d2a6b', '#5b3b1a']

/** A person's picture: their Google photo if they chose to show it, otherwise their initials on a colour. */
export function Avatar({ person, size = 40 }: { person: Pick<Author, 'user_id' | 'display_name' | 'avatar_url'>; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.4 }
  if (person.avatar_url) return <img className="avatar" src={person.avatar_url} alt="" style={style} referrerPolicy="no-referrer" loading="lazy" />
  let h = 0
  for (const c of person.user_id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const initials = person.display_name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <span className="avatar" style={{ ...style, background: COLOURS[h % COLOURS.length] }} aria-hidden="true">
      {initials || '?'}
    </span>
  )
}
