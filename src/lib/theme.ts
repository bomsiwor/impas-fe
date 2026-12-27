export type Theme = 'system' | 'light' | 'dark'

// Di luar prefix data circle ("impas:v1:circle:"), jadi tidak ikut dimuat sebagai circle.
export const THEME_KEY = 'impas:theme'

export function loadTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function saveTheme(theme: Theme): void {
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    // penyimpanan tidak tersedia: tema tetap berlaku untuk sesi ini
  }
}

export function isDark(theme: Theme, systemPrefersDark: boolean): boolean {
  return theme === 'dark' || (theme === 'system' && systemPrefersDark)
}

const query = () =>
  typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', isDark(theme, query()?.matches ?? false))
}

/** Panggil callback saat preferensi sistem berubah. Mengembalikan fungsi unsubscribe. */
export function watchSystemTheme(onChange: () => void): () => void {
  const mq = query()
  mq?.addEventListener('change', onChange)
  return () => mq?.removeEventListener('change', onChange)
}
