import { useState, type FormEvent } from 'react'
import { todayISO } from '../lib/date'
import type { Circle, Entry, EntryDraft } from '../lib/types'
import { Field, inputClass } from './Field'

type Props = {
  circle: Circle
  initial?: Entry
  onSubmit: (draft: EntryDraft) => string | null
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

  const toggle = (id: string) =>
    setParticipants((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const draft: EntryDraft =
      kind === 'debt'
        ? { type: 'debt', from, to, amount: Number(amount), note, date }
        : { type: 'split', payer, total: Number(total), participants, note, date }
    const err = onSubmit(draft)
    if (err) setError(err)
    else onClose()
  }

  const memberOptions = (
    <>
      <option value="">Pilih anggota</option>
      {circle.members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </>
  )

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
          <Field label="Peminjam (yang berhutang)">
            {(id) => (
              <select id={id} className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)}>
                {memberOptions}
              </select>
            )}
          </Field>
          <Field label="Pemberi pinjaman (yang dipiutangi)">
            {(id) => (
              <select id={id} className={inputClass} value={to} onChange={(e) => setTo(e.target.value)}>
                {memberOptions}
              </select>
            )}
          </Field>
          <Field label="Jumlah">
            {(id) => (
              <input id={id} type="number" min="1" step="1" inputMode="numeric" className={inputClass}
                value={amount} onChange={(e) => setAmount(e.target.value)} />
            )}
          </Field>
        </>
      ) : (
        <>
          <Field label="Dibayar oleh">
            {(id) => (
              <select id={id} className={inputClass} value={payer} onChange={(e) => setPayer(e.target.value)}>
                {memberOptions}
              </select>
            )}
          </Field>
          <Field label="Total">
            {(id) => (
              <input id={id} type="number" min="1" step="1" inputMode="numeric" className={inputClass}
                value={total} onChange={(e) => setTotal(e.target.value)} />
            )}
          </Field>
          <fieldset className="mb-3">
            <legend className="mb-1 flex w-full items-center justify-between text-sm font-medium text-slate-700">
              Peserta (dibagi rata)
              <button
                type="button"
                className="text-xs font-normal text-indigo-600 hover:underline"
                onClick={() =>
                  setParticipants(
                    participants.length === circle.members.length ? [] : circle.members.map((m) => m.id),
                  )
                }
              >
                Pilih semua
              </button>
            </legend>
            <div className="grid grid-cols-2 gap-1">
              {circle.members.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={participants.includes(m.id)} onChange={() => toggle(m.id)} />
                  {m.name}
                </label>
              ))}
            </div>
          </fieldset>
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

      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
          Batal
        </button>
        <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Simpan
        </button>
      </div>
    </form>
  )
}
