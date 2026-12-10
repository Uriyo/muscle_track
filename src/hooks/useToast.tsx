import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

interface Toast {
  id: number
  text: string
  tone?: 'record' | 'info'
  action?: { label: string; run: () => void }
}

const Ctx = createContext<((t: Omit<Toast, 'id'>) => void) | null>(null)

/** Short messages above the tab bar: personal bests, undo after voice logging. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const show = useCallback((t: Omit<Toast, 'id'>) => setToast({ ...t, id: Date.now() }), [])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), toast.action ? 6000 : 3500)
    return () => window.clearTimeout(id)
  }, [toast])

  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <div key={toast.id} className={`toast ${toast.tone === 'record' ? 'record' : ''}`} role="status">
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run()
                setToast(null)
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useToast() {
  const show = useContext(Ctx)
  if (!show) throw new Error('useToast must be used inside ToastProvider')
  return show
}
