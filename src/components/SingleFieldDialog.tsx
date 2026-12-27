import { useState, type FormEvent } from 'react'
import { Field, inputClass } from './Field'
import { Modal } from './Modal'

/** Dialog satu field (nama circle / link circle) dengan status menyimpan dan error inline. */
export function SingleFieldDialog({
  title, label, placeholder, submitLabel, initialValue = '', onSubmit, onClose,
}: {
  title: string
  label: string
  placeholder: string
  submitLabel: string
  initialValue?: string
  /** Mengembalikan pesan error, atau null jika berhasil (dialog ditutup). */
  onSubmit: (value: string) => Promise<string | null>
  onClose: () => void
}) {
  const [value, setValue] = useState(initialValue)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setPending(true)
    const err = await onSubmit(value)
    if (err) {
      setError(err)
      setPending(false)
    } else onClose()
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label={label}>
          {(id) => (
            <input id={id} autoFocus placeholder={placeholder} className={inputClass}
              value={value} onChange={(e) => setValue(e.target.value)} />
          )}
        </Field>
        {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
            Batal
          </button>
          <button type="submit" disabled={pending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            {pending ? 'Memproses…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
