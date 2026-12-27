import { useState, type FormEvent } from 'react'
import { todayISO } from '../lib/date'
import { paymentDraft } from '../lib/ledger'
import { formatRupiah } from '../lib/money'
import type { EntryDraft, Transfer } from '../lib/types'
import { Field, inputClass } from './Field'
import { Modal } from './Modal'
import { RupiahInput } from './RupiahInput'

type Props = {
  transfer: Transfer
  nameOf: (id: string) => string
  onSubmit: (draft: EntryDraft) => Promise<string | null>
  onClose: () => void
}

export function PayDialog({ transfer, nameOf, onSubmit, onClose }: Props) {
  const [amount, setAmount] = useState(String(transfer.amount))
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(amount)
    if (!Number.isInteger(n) || n < 1 || n > transfer.amount) {
      setError(`Nominal harus antara ${formatRupiah(1)} dan ${formatRupiah(transfer.amount)}`)
      return
    }
    setPending(true)
    const err = await onSubmit(paymentDraft(transfer, n, note, todayISO()))
    if (err) {
      setError(err)
      setPending(false)
    } else onClose()
  }

  return (
    <Modal title="Bayar hutang" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="mb-4 text-sm text-slate-600">
          {nameOf(transfer.from)} membayar {nameOf(transfer.to)} (maksimal {formatRupiah(transfer.amount)}).
          Isi nominal lebih kecil untuk cicilan.
        </p>
        <Field label="Nominal">
          {(id) => (
            <RupiahInput id={id} value={amount} onChange={setAmount} />
          )}
        </Field>
        <Field label="Keterangan (opsional)">
          {(id) => <input id={id} type="text" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />}
        </Field>
        {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
            Batal
          </button>
          <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            {pending ? 'Menyimpan…' : 'Simpan pelunasan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
