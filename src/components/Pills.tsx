import { useId } from 'react'
import type { Member } from '../lib/types'

const pill = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
    on
      ? 'border-indigo-600 bg-indigo-600 text-white'
      : 'border-slate-300 bg-surface text-slate-700 hover:border-indigo-400'
  }`

/** Pilih satu anggota. */
export function PillSelect({
  label,
  members,
  value,
  onChange,
}: {
  label: string
  members: Member[]
  value: string
  onChange: (id: string) => void
}) {
  const id = useId()
  return (
    <div className="mb-3">
      <span id={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-2">
        {members.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={value === m.id}
            onClick={() => onChange(m.id)} className={pill(value === m.id)}>
            {m.name}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Pilih banyak anggota. */
export function PillMulti({
  label,
  members,
  value,
  onChange,
}: {
  label: string
  members: Member[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const id = useId()
  const all = value.length === members.length
  const toggle = (mid: string) =>
    onChange(value.includes(mid) ? value.filter((x) => x !== mid) : [...value, mid])
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-center justify-between">
        <span id={id} className="text-sm font-medium text-slate-700">{label}</span>
        <button type="button" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
          onClick={() => onChange(all ? [] : members.map((m) => m.id))}>
          Pilih semua
        </button>
      </div>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {members.map((m) => (
          <button key={m.id} type="button" role="checkbox" aria-checked={value.includes(m.id)}
            onClick={() => toggle(m.id)} className={pill(value.includes(m.id))}>
            {m.name}
          </button>
        ))}
      </div>
    </div>
  )
}
