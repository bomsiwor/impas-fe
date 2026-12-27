import { compareCircles } from './circleOps'
import type { Circle } from './types'

// Versi skema ada di prefix; ubah ke v2 + migrasi jika bentuk data berubah.
const PREFIX = 'impas:v1:circle:'

export type LoadResult = { circles: Circle[]; errors: string[] }

function isCircle(v: unknown): v is Circle {
  if (typeof v !== 'object' || v === null) return false
  const c = v as Record<string, unknown>
  return (
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    Array.isArray(c.members) &&
    Array.isArray(c.entries)
  )
}

/** Data rusak dilewati dan dilaporkan; tidak pernah ditimpa atau dihapus. */
export function loadCircles(): LoadResult {
  const circles: Circle[] = []
  const errors: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(PREFIX)) continue
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '')
      if (isCircle(parsed)) circles.push(parsed)
      else errors.push(`Data circle "${key}" tidak valid dan dilewati.`)
    } catch {
      errors.push(`Data circle "${key}" rusak dan dilewati.`)
    }
  }
  circles.sort(compareCircles)
  return { circles, errors }
}

/** Melempar error jika penyimpanan penuh/ditolak. */
export function saveCircle(circle: Circle): void {
  localStorage.setItem(PREFIX + circle.id, JSON.stringify(circle))
}

export function removeCircle(id: string): void {
  localStorage.removeItem(PREFIX + id)
}
