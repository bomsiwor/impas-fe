export type Viewer = { id: string; name: string; color: string }

const ANIMALS = [
  'Kucing', 'Elang', 'Kelinci', 'Harimau', 'Panda', 'Rusa', 'Camar', 'Kura-kura',
  'Burung Hantu', 'Musang', 'Bebek', 'Lumba-lumba', 'Kupu-kupu', 'Beruang', 'Kuda Nil', 'Jerapah',
]
const TRAITS = [
  'Ceria', 'Tenang', 'Gesit', 'Ramah', 'Cerdas', 'Santai', 'Berani', 'Lincah', 'Riang', 'Bijak', 'Kalem', 'Sigap',
]
// Warna cukup gelap agar teks putih terbaca di mode terang maupun gelap.
const COLORS = ['#6366f1', '#0284c7', '#059669', '#d97706', '#dc2626', '#db2777', '#7c3aed', '#0d9488']

const KEY = 'impas:viewer'

export function generateViewer(rand: () => number = Math.random, id: string = crypto.randomUUID()): Viewer {
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length) % xs.length]
  return { id, name: `${pick(ANIMALS)} ${pick(TRAITS)}`, color: pick(COLORS) }
}

function isViewer(v: unknown): v is Viewer {
  if (typeof v !== 'object' || v === null) return false
  const x = v as Record<string, unknown>
  return typeof x.id === 'string' && typeof x.name === 'string' && typeof x.color === 'string'
}

/** Identitas anonim per perangkat: dibuat sekali lalu diingat. */
export function loadViewer(): Viewer {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (isViewer(parsed)) return parsed
  } catch {
    // jatuh ke pembuatan baru
  }
  const viewer = generateViewer()
  try {
    localStorage.setItem(KEY, JSON.stringify(viewer))
  } catch {
    // tidak tersimpan: nama baru dibuat tiap sesi
  }
  return viewer
}

export const initialOf = (name: string) => name.trim().charAt(0).toUpperCase()
