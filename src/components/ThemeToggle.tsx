import { useEffect, useState, type ReactNode } from 'react'
import { applyTheme, loadTheme, saveTheme, watchSystemTheme, type Theme } from '../lib/theme'

const svg = (children: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const MonitorIcon = () =>
  svg(<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>)
const SunIcon = () =>
  svg(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>)
const MoonIcon = () =>
  svg(<><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /><path d="M17 3v3M15.5 4.5h3" /></>)

const OPTIONS: { value: Theme; label: string; icon: ReactNode }[] = [
  { value: 'system', label: 'Sistem', icon: <MonitorIcon /> },
  { value: 'light', label: 'Terang', icon: <SunIcon /> },
  { value: 'dark', label: 'Gelap', icon: <MoonIcon /> },
]

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(loadTheme)

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    return watchSystemTheme(() => applyTheme('system'))
  }, [theme])

  const choose = (t: Theme) => {
    setTheme(t)
    saveTheme(t)
  }
  const index = OPTIONS.findIndex((o) => o.value === theme)

  return (
    <div role="radiogroup" aria-label="Tema"
      className="relative inline-flex rounded-full border border-slate-200 bg-slate-100 p-1">
      {/* Penanda aktif: lingkaran yang bergeser ke pilihan terpilih. */}
      <span aria-hidden="true" data-testid="theme-thumb"
        className="absolute left-1 top-1 h-8 w-8 rounded-full bg-surface shadow-sm ring-1 ring-slate-300 transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${index * 100}%)` }} />
      {OPTIONS.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={theme === o.value} aria-label={o.label}
          title={o.label} onClick={() => choose(o.value)}
          className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
            theme === o.value ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}>
          {o.icon}
        </button>
      ))}
    </div>
  )
}
