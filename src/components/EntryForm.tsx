import { useState, type FormEvent } from 'react'
import { todayISO } from '../lib/date'
import type { Circle, Entry, EntryDraft } from '../lib/types'
import { Field, inputClass } from './Field'
import { PillMulti, PillSelect } from './Pills'

type Props = {
  circle: Circle
  initial?: Entry
  onSubmit: (draft: EntryDraft) => Promise<string | null>
  onClose: () => void
}

export function EntryForm({ circle, initial, onSubmit, onClose }: Props) {
  const [kind, setKind] = useState<'debt' | 'split'>(initial?.type ?? 'debt')
  const [from, setFrom] = useState(initial?.type === 'debt' ? initial.from : '')
  const [to, setTo] = useState(initial?.type === 'debt' ? initial.to : '')
  const [amount, setAmount] = useState(initial?.type === 'debt' ? String(initial.amount) : '')
  const [payer, setPayer] = useState(initial?.type === 'split' ? initial.payer : '')
  const [total, setTotal] = useState(initial?.type === 'split' ? String(initial.total) : '')
  const [participants, setParticipants] = useState<string[]>(
    initial?.type === 'split' ? initial.participants : [],
  )
  const [note, setNote] = useState(initial?.note ?? '')
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const draft: EntryDraft =
      kind === 'debt'
        ? { type: 'debt', from, to, amount: Number(amount), note, date }
        : { type: 'split', payer, total: Number(total), participants, note, date }
    setPending(true)
    const err = await onSubmit(draft)
    if (err) {
      setError(err)
      setPending(false)
    } else onClose()
  }

  return (
    <form onSubmit={submit}>
      {!initial && (
        <div className="mb-4 flex gap-2">
          {(['debt', 'split'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                kind === k ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {k === 'debt' ? 'Hutang' : 'Patungan'}
            </button>
          ))}
        </div>
      )}

      {kind === 'debt' ? (
        <>
          <PillSelect label="Peminjam (yang berhutang)" members={circle.members} value={from}
            onChange={(id) => { setFrom(id); if (to === id) setTo('') }} />
          <PillSelect label="Pemberi pinjaman (yang dipiutangi)" members={circle.members} value={to}
            onChange={(id) => { setTo(id); if (from === id) setFrom('') }} />
          <Field label="Jumlah">
            {(id) => (
              <input id={id} type="number" min="1" step="1" inputMode="numeric" className={inputClass}
                value={amount} onChange={(e) => setAmount(e.target.value)} />
            )}
          </Field>
        </>
      ) : (
        <>
          <PillSelect label="Dibayar oleh" members={circle.members} value={payer} onChange={setPayer} />
          <Field label="Total">
            {(id) => (
              <input id={id} type="number" min="1" step="1" inputMode="numeric" className={inputClass}
                value={total} onChange={(e) => setTotal(e.target.value)} />
            )}
          </Field>
          <PillMulti label="Peserta (dibagi rata)" members={circle.members} value={participants} onChange={setParticipants} />
        </>
      )}

      <Field label="Keterangan">
        {(id) => (
          <input id={id} type="text" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
        )}
      </Field>
      <Field label="Tanggal">
        {(id) => (
          <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
        )}
      </Field>

      {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
          Batal
        </button>
        <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </form>
  )
}
