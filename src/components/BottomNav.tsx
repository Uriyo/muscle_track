import { NavLink } from 'react-router'

const icon = {
  home: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  ),
  summary: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20V11M10 20V4M16 20v-6M22 20H2" />
    </svg>
  ),
  weight: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M8 10a4 4 0 0 1 8 0M12 10l1.8-2.4" />
    </svg>
  ),
  library: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 3v18M9 3v18M14 4l5 16.5" />
    </svg>
  ),
}

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <NavLink to="/" end>
        {icon.home}
        <span>Home</span>
      </NavLink>
      <NavLink to="/summary">
        {icon.summary}
        <span>Summary</span>
      </NavLink>
      <NavLink to="/weight">
        {icon.weight}
        <span>Weight</span>
      </NavLink>
      <NavLink to="/library">
        {icon.library}
        <span>Library</span>
      </NavLink>
    </nav>
  )
}
