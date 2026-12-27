import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastApi } from '../store/toastContext'

type Kind = 'success' | 'error'
type Item = { id: number; kind: Kind; message: string }

const DURATION: Record<Kind, number> = { success: 3000, error: 5000 }
const MAX_VISIBLE = 4

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const timers = useRef(new Map<number, number>())
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setItems((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const push = useCallback(
    (kind: Kind, message: string) => {
      const id = nextId.current++
      setItems((prev) => [...prev.slice(-(MAX_VISIBLE - 1)), { id, kind, message }])
      timers.current.set(id, window.setTimeout(() => dismiss(id), DURATION[kind]))
    },
    [dismiss],
  )

  useEffect(() => {
    const t = timers.current
    return () => {
      t.forEach((handle) => window.clearTimeout(handle))
      t.clear()
    }
  }, [])

  const api = useMemo<ToastApi>(
    () => ({ success: (m) => push('success', m), error: (m) => push('error', m) }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2 px-4"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex w-full max-w-sm animate-modal-in items-start gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-lg motion-reduce:animate-none ${
              t.kind === 'error' ? 'bg-red-600' : 'bg-emerald-600'
            }`}
          >
            <span>{t.message}</span>
            <button
              aria-label="Tutup notifikasi"
              onClick={() => dismiss(t.id)}
              className="ml-auto leading-none text-white/80 hover:text-white"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
