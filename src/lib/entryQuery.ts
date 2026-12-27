import type { Entry } from './types'

export type SortKey = 'newest' | 'oldest' | 'amount-desc' | 'amount-asc'

export type EntryQuery = {
  /** Cari di keterangan saja (tanpa membedakan huruf besar-kecil). */
  search: string
  sort: SortKey
  /** Kosong = semua. Beberapa pilihan berarti salah satu cocok. */
  creditors: string[]
  debtors: string[]
  /** YYYY-MM-DD, inklusif; kosong = tanpa batas. */
  from: string
  to: string
}

export const DEFAULT_QUERY: EntryQuery = {
  search: '',
  sort: 'newest',
  creditors: [],
  debtors: [],
  from: '',
  to: '',
}

export const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Terbaru',
  oldest: 'Terlama',
  'amount-desc': 'Nominal terbesar',
  'amount-asc': 'Nominal terkecil',
}

/** Pelaku sebuah catatan: kreditur (yang dipiutangi) dan debitur (yang berhutang). */
export function partiesOf(e: Entry): { creditors: string[]; debtors: string[] } {
  if (e.type === 'split') return { creditors: [e.payer], debtors: e.participants.filter((p) => p !== e.payer) }
  // Pelunasan menyimpan arah terbalik dari hutangnya: from = penerima (kreditur), to = pembayar (debitur).
  return e.isPayment
    ? { creditors: [e.from], debtors: [e.to] }
    : { creditors: [e.to], debtors: [e.from] }
}

export const amountOf = (e: Entry): number => (e.type === 'split' ? e.total : e.amount)

export function isFiltered(q: EntryQuery): boolean {
  return (
    q.search.trim() !== '' || q.creditors.length > 0 || q.debtors.length > 0 || q.from !== '' || q.to !== ''
  )
}

/** Urutan dasar; seri (tanggal atau nominal sama) diurutkan menurut urutan input. */
export function sortEntries(entries: Entry[], sort: SortKey = 'newest'): Entry[] {
  const cmp: Record<SortKey, (a: Entry, b: Entry) => number> = {
    newest: (a, b) => b.date.localeCompare(a.date),
    oldest: (a, b) => a.date.localeCompare(b.date),
    'amount-desc': (a, b) => amountOf(b) - amountOf(a),
    'amount-asc': (a, b) => amountOf(a) - amountOf(b),
  }
  const newestFirst = sort !== 'oldest'
  return entries
    .map((e, i) => ({ e, i }))
    // Seri: input yang lebih baru tampil dulu, kecuali pada urutan "terlama".
    .sort((a, b) => cmp[sort](a.e, b.e) || (newestFirst ? b.i - a.i : a.i - b.i))
    .map((x) => x.e)
}

export function queryEntries(entries: Entry[], q: EntryQuery): Entry[] {
  const needle = q.search.trim().toLowerCase()
  const matches = (e: Entry): boolean => {
    if (needle && !e.note.toLowerCase().includes(needle)) return false
    if (q.from && e.date < q.from) return false
    if (q.to && e.date > q.to) return false
    const p = partiesOf(e)
    if (q.creditors.length && !p.creditors.some((id) => q.creditors.includes(id))) return false
    if (q.debtors.length && !p.debtors.some((id) => q.debtors.includes(id))) return false
    return true
  }
  return sortEntries(entries.filter(matches), q.sort)
}
