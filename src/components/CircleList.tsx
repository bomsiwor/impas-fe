import { useState, type FormEvent } from 'react'
import { useCircles } from '../store/useCircles'
import { useToast } from '../store/useToast'
import { ConfirmDialog } from './ConfirmDialog'
import { Field, inputClass } from './Field'
import { Modal } from './Modal'
import { RowMenu } from './RowMenu'

function CreateCircleDialog({ onClose }: { onClose: () => void }) {
  const { createCircle } = useCircles()
  const toast = useToast()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = createCircle(name)
    if (err) setError(err)
    else {
      toast.success(`Circle "${name.trim()}" dibuat`)
      onClose()
    }
  }

  return (
    <Modal title="Buat circle" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Nama circle">
          {(id) => (
            <input id={id} autoFocus placeholder="mis. Geng Kantor" className={inputClass}
              value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
            Batal
          </button>
          <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Simpan
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function CircleList({ onSelect }: { onSelect: (id: string) => void }) {
  const { circles, deleteCircle } = useCircles()
  const toast = useToast()
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null)

  return (
    <section>
      <button onClick={() => setCreating(true)}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        Buat circle
      </button>

      {circles.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">Belum ada circle. Buat satu untuk mulai mencatat.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {circles.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <button onClick={() => onSelect(c.id)}
                className="flex-1 rounded-lg border border-slate-200 bg-surface px-4 py-3 text-left hover:border-indigo-400">
                <span className="font-medium text-slate-900">{c.name}</span>
                <span className="ml-2 text-sm text-slate-500">{c.members.length} anggota</span>
              </button>
              <RowMenu
                label={c.name}
                items={[{ label: 'Hapus', danger: true, onSelect: () => setDeleting({ id: c.id, name: c.name }) }]}
              />
            </li>
          ))}
        </ul>
      )}

      {creating && <CreateCircleDialog onClose={() => setCreating(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Hapus circle?"
          message={`Circle "${deleting.name}" beserta semua anggota dan catatannya akan dihapus permanen.`}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            const err = deleteCircle(deleting.id)
            if (err) toast.error(err)
            else toast.success(`Circle "${deleting.name}" dihapus`)
            setDeleting(null)
          }}
        />
      )}
    </section>
  )
}
