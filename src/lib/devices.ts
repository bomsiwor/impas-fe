// Penyimpanan di perangkat ini: hanya token circle yang pernah dibuka. Data circle ada di server.
export type SavedCircle = { token: string; adminToken?: string }

const KEY = 'impas:v2:circles'

function isSaved(v: unknown): v is SavedCircle {
  if (typeof v !== 'object' || v === null) return false
  const s = v as Record<string, unknown>
  return typeof s.token === 'string' && s.token !== '' && (s.adminToken === undefined || typeof s.adminToken === 'string')
}

export function loadSaved(): SavedCircle[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isSaved) : []
  } catch {
    return []
  }
}

function write(list: SavedCircle[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // penyimpanan penuh/ditolak: daftar tetap berlaku untuk sesi ini lewat state
  }
}

/** Menambah circle; jika token sudah ada, token admin yang sudah tersimpan dipertahankan. */
export function addSaved(list: SavedCircle[], entry: SavedCircle): SavedCircle[] {
  const existing = list.find((s) => s.token === entry.token)
  const next = existing
    ? list.map((s) => (s.token === entry.token ? { ...s, adminToken: s.adminToken ?? entry.adminToken } : s))
    : [...list, entry]
  write(next)
  return next
}

export function removeSaved(list: SavedCircle[], token: string): SavedCircle[] {
  const next = list.filter((s) => s.token !== token)
  write(next)
  return next
}

const TOKEN = /^[A-Za-z0-9_-]{20,}$/

/** Menerima link lengkap (`…#/c/<token>`) atau token mentah. Mengembalikan null jika tidak valid. */
export function parseToken(input: string): string | null {
  const text = input.trim()
  const fromLink = /#\/c\/([^/?\s]+)/.exec(text)?.[1]
  const candidate = fromLink ?? text
  return TOKEN.test(candidate) ? candidate : null
}
