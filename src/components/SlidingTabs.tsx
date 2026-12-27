import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

export type TabItem<T extends string> = { id: T; label: string }

type Props<T extends string> = {
  tabs: TabItem<T>[]
  value: T
  onChange: (id: T) => void
  /** Isi panel tab yang aktif. */
  children: ReactNode
}

/**
 * Tab dengan indikator yang meluncur ke tab aktif dan konten yang masuk dari arah
 * sesuai urutan tab (maju: dari kanan, mundur: dari kiri).
 */
export function SlidingTabs<T extends string>({ tabs, value, onChange, children }: Props<T>) {
  const baseId = useId()
  const index = Math.max(0, tabs.findIndex((t) => t.id === value))
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null)

  // Arah slide diturunkan dari perubahan indeks (juga untuk perpindahan lewat kode, bukan hanya klik).
  const [prev, setPrev] = useState({ index, dir: 0 })
  if (prev.index !== index) setPrev({ index, dir: index > prev.index ? 1 : -1 })

  useLayoutEffect(() => {
    const el = buttons.current[index]
    if (!el) return
    const measure = () => setBar({ left: el.offsetLeft, width: el.offsetWidth })
    measure()
    window.addEventListener('resize', measure)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(el)
    return () => {
      window.removeEventListener('resize', measure)
      ro?.disconnect()
    }
  }, [index, tabs])

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1
    const next =
      e.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (next === null) return
    e.preventDefault()
    onChange(tabs[next].id)
    buttons.current[next]?.focus()
  }

  const slide =
    prev.dir === 0 ? '' : prev.dir > 0 ? 'animate-slide-in-right' : 'animate-slide-in-left'

  return (
    <div>
      <div role="tablist" aria-label="Bagian circle" onKeyDown={onKeyDown}
        className="relative mb-6 flex border-b border-slate-200">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              buttons.current[i] = el
            }}
            role="tab"
            id={`${baseId}-tab-${t.id}`}
            aria-selected={i === index}
            aria-controls={`${baseId}-panel`}
            tabIndex={i === index ? 0 : -1}
            onClick={() => onChange(t.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              i === index ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
        {bar && (
          <span
            aria-hidden="true"
            data-testid="tab-indicator"
            // Dipasang setelah posisinya terukur, jadi tidak ada transisi saat pertama tampil.
            className="pointer-events-none absolute -bottom-px left-0 h-0.5 rounded-full bg-indigo-600 transition-[transform,width] duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none dark:bg-indigo-400"
            style={{ transform: `translateX(${bar.left}px)`, width: bar.width }}
          />
        )}
      </div>

      <div className="overflow-x-clip">
        <div
          key={value}
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-tab-${value}`}
          className={`${slide} motion-reduce:animate-none`}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
