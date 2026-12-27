import { useState } from 'react'
import { DEFAULT_QUERY, SORT_LABELS, isFiltered, queryEntries, type EntryQuery, type SortKey } from '../lib/entryQuery'
import type { Entry, Member } from '../lib/types'
import { inputClass } from './Field'
import { EntryList } from './EntryList'
import { Modal } from './Modal'
import { PillMulti } from './Pills'

type Props = {
  entries: Entry[]
  members: Member[]
  nameOf: (id: string) => string
  onEdit: (e: Entry) => void
  onRemove: (e: Entry) => void
}

const dateFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const showDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return dateFmt.format(new Date(y, m - 1, d))
}

function dateLabel(from: string, to: string): string {
  if (from && to) return `${showDate(from)} – ${showDate(to)}`
  return from ? `Dari ${showDate(from)}` : `Sampai ${showDate(to)}`
}

export function HistoryTab({ entries, members, nameOf, onEdit, onRemove }: Props) {
  const [query, setQuery] = useState<EntryQuery>(DEFAULT_QUERY)
  const [open, setOpen] = useState(false)
  const set = (patch: Partial<EntryQuery>) => setQuery((q) => ({ ...q, ...patch }))

  const result = queryEntries(entries, query)
  const filtered = isFiltered(query)
  const names = (ids: string[]) => ids.map(nameOf).join(', ')
  // Info filter yang aktif (pencarian sudah terlihat di kolomnya sendiri).
  const chips: { key: string; label: string; clear: Partial<EntryQuery> }[] = [
    ...(query.creditors.length ? [{ key: 'creditors', label: `Kreditur: ${names(query.creditors)}`, clear: { creditors: [] } }] : []),
    ...(query.debtors.length ? [{ key: 'debtors', label: `Debitur: ${names(query.debtors)}`, clear: { debtors: [] } }] : []),
    ...(query.from || query.to
      ? [{ key: 'date', label: `Tanggal: ${dateLabel(query.from, query.to)}`, clear: { from: '', to: '' } }]
      : []),
  ]

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Cari keterangan" placeholder="Cari keterangan…" className={`${inputClass} min-w-0 flex-1`}
          value={query.search} onChange={(e) => set({ search: e.target.value })} />
        <select aria-label="Urutkan" className={`${inputClass} w-auto`} value={query.sort}
          onChange={(e) => set({ sort: e.target.value as SortKey })}>
          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
            <option key={k} value={k}>{SORT_LABELS[k]}</option>
          ))}
        </select>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
          Filter{chips.length > 0 ? ` (${chips.length})` : ''}
        </button>
      </div>

      {chips.length > 0 && (
        <ul aria-label="Filter aktif" className="mb-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <li key={c.key} className="flex items-center gap-1 rounded-full bg-indigo-50 py-1 pl-3 pr-1 text-sm text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
              <span>{c.label}</span>
              <button type="button" aria-label={`Hapus filter ${c.label}`} onClick={() => set(c.clear)}
                className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-indigo-100 dark:hover:bg-indigo-900">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {filtered && (
        <p role="status" className="mb-2 flex items-center justify-between text-sm text-slate-500">
          <span>{result.length} dari {entries.length} catatan</span>
          <button type="button" onClick={() => set({ ...DEFAULT_QUERY, sort: query.sort })}
            className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Reset filter
          </button>
        </p>
      )}

      {open && (
        <Modal title="Filter riwayat" onClose={() => setOpen(false)}>
          <PillMulti label="Kreditur (yang dipiutangi)" members={members} value={query.creditors}
            onChange={(creditors) => set({ creditors })} />
          <PillMulti label="Debitur (yang berhutang)" members={members} value={query.debtors}
            onChange={(debtors) => set({ debtors })} />
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Dari tanggal
              <input type="date" className={`${inputClass} mt-1`} value={query.from}
                onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Sampai tanggal
              <input type="date" className={`${inputClass} mt-1`} value={query.to}
                onChange={(e) => set({ to: e.target.value })} />
            </label>
          </div>
          <p className="mb-3 text-sm text-slate-500">{result.length} dari {entries.length} catatan cocok</p>
          <div className="flex justify-end gap-2">
            <button type="button" disabled={chips.length === 0}
              onClick={() => set({ creditors: [], debtors: [], from: '', to: '' })}
              className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40">
              Reset
            </button>
            <button type="button" onClick={() => setOpen(false)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              Selesai
            </button>
          </div>
        </Modal>
      )}

      <EntryList entries={result} ordered nameOf={nameOf} onEdit={onEdit} onRemove={onRemove}
        emptyText={filtered ? 'Tidak ada catatan yang cocok.' : 'Belum ada catatan.'} />
    </div>
  )
}
