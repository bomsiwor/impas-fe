import { useRef, useState } from 'react'
import { initialOf, type Viewer } from '../lib/viewer'
import { useDismiss } from './useDismiss'

const MAX_SHOWN = 4

export function PresenceAvatars({ viewers, meId }: { viewers: Viewer[]; meId: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(open, ref, () => setOpen(false))

  // Kamu di depan, sisanya urut nama.
  const sorted = [...viewers].sort(
    (a, b) => Number(b.id === meId) - Number(a.id === meId) || a.name.localeCompare(b.name),
  )
  const shown = sorted.slice(0, MAX_SHOWN)
  const extra = sorted.length - shown.length
  const label = sorted.length > 1 ? `${sorted.length} orang melihat` : 'Hanya kamu'

  return (
    <div ref={ref} className="relative">
      <button
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-slate-100"
      >
        <span className="flex -space-x-2">
          {shown.map((v) => (
            <span
              key={v.id}
              style={{ backgroundColor: v.color }}
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-surface"
            >
              {initialOf(v.name)}
            </span>
          ))}
          {extra > 0 && (
            <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-300 text-xs font-semibold text-slate-800 ring-2 ring-surface">
              +{extra}
            </span>
          )}
        </span>
        <span className="text-xs text-slate-500">{label}</span>
      </button>
      {open && (
        <ul role="list" aria-label="Sedang melihat"
          className="absolute right-0 z-10 mt-1 w-52 rounded-lg border border-slate-200 bg-surface py-1 shadow-lg">
          {sorted.map((v) => (
            <li key={v.id} className="flex items-center gap-2 px-3 py-1.5 text-sm text-slate-700">
              <span style={{ backgroundColor: v.color }} aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white">
                {initialOf(v.name)}
              </span>
              <span className="truncate">{v.name}</span>
              {v.id === meId && <span className="text-xs text-slate-500">(Kamu)</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
