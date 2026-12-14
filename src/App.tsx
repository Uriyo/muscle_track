import { Feed } from './screens/Feed'
import { FeedEditProfile, FeedPeople, FeedPostScreen, FeedProfileScreen } from './screens/FeedPages'
import { lazy, Suspense, useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router'
import { BottomNav } from './components/BottomNav'
import { MiniPlayer } from './components/MiniPlayer'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { RestTimerProvider } from './hooks/useRestTimer'
import { ToastProvider } from './hooks/useToast'
import { startNextWorkout } from './lib/workouts'
import { Account } from './screens/Account'
import { Home } from './screens/Home'
import { Library } from './screens/Library'
import { NewExercise } from './screens/NewExercise'
import { RoutineEditor } from './screens/Routines'
import { Summary } from './screens/Summary'
import { Body } from './screens/Body'
import { Welcome } from './screens/Welcome'
import { Workout } from './screens/Workout'
import { Wrapped } from './screens/Wrapped'
import { FlowPlayer } from './screens/FlowPlayer'
import { FlowEditor, FlowScreen } from './screens/Yoga'
import { Records } from './screens/Records'
import { WorkoutDetail } from './screens/WorkoutDetail'

// Development only: a sheet of every form demo, for checking the drawings. Not in production builds.
const DemoSheet = import.meta.env.DEV ? lazy(() => import('./screens/DemoSheet')) : null

const WELCOME_KEY = 'welcome-done'

/** Home-screen shortcuts open the app with ?go=…: act on it once, then tidy the address. */
function ShortcutHandler() {
  const navigate = useNavigate()
  useEffect(() => {
    const url = new URL(window.location.href)
    const go = url.searchParams.get('go')
    if (!go) return
    url.searchParams.delete('go')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
    if (go === 'start') void startNextWorkout().then(() => navigate('/workout'))
    else if (go === 'weight') navigate('/body')
    else if (go === 'meal') navigate('/body?tab=food')
    else if (go === 'week') navigate('/summary')
  }, [navigate])
  return null
}

function Shell() {
  const { cloud, session } = useAuth()
  const [welcomeDone, setWelcomeDone] = useState(() => localStorage.getItem(WELCOME_KEY) === '1')

  if (cloud && session === undefined) return null // restoring a saved sign-in
  if (cloud && !session && !welcomeDone) {
    return (
      <Welcome
        onSkip={() => {
          localStorage.setItem(WELCOME_KEY, '1')
          setWelcomeDone(true)
        }}
      />
    )
  }
  if (session && !welcomeDone) localStorage.setItem(WELCOME_KEY, '1')

  return (
    <div className="app">
      <ShortcutHandler />
      <main className="screen">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/workout" element={<Workout />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/feed/post/:id" element={<FeedPostScreen />} />
          <Route path="/feed/u/:handle" element={<FeedProfileScreen />} />
          <Route path="/feed/people" element={<FeedPeople />} />
          <Route path="/feed/me/edit" element={<FeedEditProfile />} />
          <Route path="/summary" element={<Summary />} />
          <Route path="/body" element={<Body />} />
          <Route path="/library" element={<Library />} />
          <Route path="/history/:id" element={<WorkoutDetail />} />
          <Route path="/exercises/new" element={<NewExercise />} />
          <Route path="/account" element={<Account />} />
          <Route path="/routines/:id" element={<RoutineEditor />} />
          <Route path="/yoga/flow/:id" element={<FlowScreen />} />
          <Route path="/yoga/flow/:id/edit" element={<FlowEditor />} />
          <Route path="/yoga/new" element={<FlowEditor />} />
          <Route path="/yoga/play/:id" element={<FlowPlayer />} />
          <Route path="/records" element={<Records />} />
          <Route path="/wrapped/:month" element={<Wrapped />} />
          <Route path="/routines" element={<Navigate to="/library?tab=routines" replace />} />
          {DemoSheet && (
            <Route
              path="/dev/demos"
              element={
                <Suspense>
                  <DemoSheet />
                </Suspense>
              }
            />
          )}
          {/* Old addresses */}
          <Route path="/week" element={<Navigate to="/summary" replace />} />
          <Route path="/weight" element={<Navigate to="/body" replace />} />
          <Route path="/history" element={<Navigate to="/library" replace />} />
          <Route path="/exercises" element={<Navigate to="/library?tab=exercises" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <div className="dock">
        <MiniPlayer />
        <BottomNav />
      </div>
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <RestTimerProvider>
          <ToastProvider>
            <Shell />
          </ToastProvider>
        </RestTimerProvider>
      </AuthProvider>
    </HashRouter>
  )
}
