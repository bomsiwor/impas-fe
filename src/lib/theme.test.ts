import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applyTheme, isDark, loadTheme, saveTheme, THEME_KEY } from './theme'

beforeEach(() => localStorage.clear())
afterEach(() => document.documentElement.classList.remove('dark'))

describe('theme', () => {
  it('isDark: sistem mengikuti preferensi, gelap/terang memaksa', () => {
    expect(isDark('system', true)).toBe(true)
    expect(isDark('system', false)).toBe(false)
    expect(isDark('dark', false)).toBe(true)
    expect(isDark('light', true)).toBe(false)
  })

  it('default sistem; simpan dan muat; sistem menghapus kunci', () => {
    expect(loadTheme()).toBe('system')
    saveTheme('dark')
    expect(loadTheme()).toBe('dark')
    saveTheme('light')
    expect(loadTheme()).toBe('light')
    saveTheme('system')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
    localStorage.setItem(THEME_KEY, 'aneh')
    expect(loadTheme()).toBe('system')
  })

  it('applyTheme menambah/menghapus class dark', () => {
    applyTheme('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    applyTheme('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
