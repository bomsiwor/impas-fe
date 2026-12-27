import { useEffect, useState } from 'react'
import { applyTheme, loadTheme, saveTheme, watchSystemTheme, type Theme } from '../lib/theme'

const OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Sistem' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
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

  return (
    <div role="radiogroup" aria-label="Tema" className="inline-flex rounded-lg border border-slate-300 p-0.5 text-xs">
      {OPTIONS.map((o) => (
        <button key={o.value} role="radio" aria-checked={theme === o.value} onClick={() => choose(o.value)}
          className={`rounded-md px-2.5 py-1 font-medium ${
            theme === o.value ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
