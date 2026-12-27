import { useEffect, useState, type FormEvent } from 'react'
import { circleHash } from '../lib/route'
import { navigate } from '../lib/useRoute'
import { useCircles } from '../store/useCircles'
import { useToast } from '../store/useToast'
import { ConfirmDialog } from './ConfirmDialog'
import { Field, inputClass } from './Field'
import { Modal } from './Modal'
import { RowMenu, type RowMenuItem } from './RowMenu'

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" aria-hidden="true">
      <path d="M8 3v10M3 8h10" />
    </svg>
  )
}

/** Dialog satu field (nama circle / link circle) dengan status menyimpan dan error inline. */
function SingleFieldDialog({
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

type Pending = { kind: 'forget' | 'delete' | 'rename'; token: string; name: string }

export function CircleList() {
  const { saved, summaries, loading, loadError, createCircle, joinCircle, renameCircle, forget, deleteForEveryone, refreshSummaries } =
    useCircles()
  const toast = useToast()
  const [dialog, setDialog] = useState<'create' | 'join' | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)

  // Jumlah anggota bisa berubah saat kita di halaman circle; ambil ulang saat kembali ke daftar.
  useEffect(() => {
    const t = window.setTimeout(() => void refreshSummaries(), 0)
    return () => window.clearTimeout(t)
  }, [refreshSummaries])

  const createButton = (
    <button onClick={() => setDialog('create')}
      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
      <PlusIcon />
      Buat circle
    </button>
  )
  const joinButton = (cls: string) => (
    <button onClick={() => setDialog('join')} className={cls}>Gabung lewat link</button>
  )

  const menuFor = (token: string, name: string, adminToken?: string): RowMenuItem[] => [
    { label: 'Ubah nama', onSelect: () => setPending({ kind: 'rename', token, name }) },
    { label: 'Keluarkan dari daftar', onSelect: () => setPending({ kind: 'forget', token, name }) },
    ...(adminToken
      ? [{ label: 'Hapus untuk semua orang', danger: true, onSelect: () => setPending({ kind: 'delete', token, name }) }]
      : []),
  ]

  return (
    <section className="flex min-h-full flex-1 flex-col">
      {saved.length === 0 ? (
        // Empty state: label di atas, tombol di tengah area yang tersisa.
        <div data-testid="empty-state" className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
          <p className="max-w-xs text-sm text-slate-500">Belum ada circle. Buat satu untuk mulai mencatat.</p>
          {createButton}
          {joinButton('text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400')}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {createButton}
            {joinButton('rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100')}
          </div>
          {loadError && (
            <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">
              Gagal memperbarui daftar.{' '}
              <button onClick={() => void refreshSummaries()} className="font-medium underline">Coba lagi</button>
            </p>
          )}
          <ul className="mt-4 space-y-2">
            {saved.map((s) => {
              const summary = summaries[s.token]
              const name = summary?.name ?? (loading ? 'Memuat…' : 'Circle tidak tersedia')
              return (
                <li key={s.token} className="flex items-center gap-2">
                  <button onClick={() => navigate(circleHash(s.token))}
                    className="flex-1 rounded-lg border border-slate-200 bg-surface px-4 py-3 text-left hover:border-indigo-400">
                    <span className="font-medium text-slate-900">{name}</span>
                    {summary && <span className="ml-2 text-sm text-slate-500">{summary.memberCount} anggota</span>}
                  </button>
                  <RowMenu label={name} items={menuFor(s.token, name, s.adminToken)} />
                </li>
              )
            })}
          </ul>
        </>
      )}

      {dialog === 'create' && (
        <SingleFieldDialog
          title="Buat circle" label="Nama circle" placeholder="mis. Geng Kantor" submitLabel="Simpan"
          onClose={() => setDialog(null)}
          onSubmit={async (name) => {
            const err = await createCircle(name)
            if (!err) toast.success(`Circle "${name.trim()}" dibuat`)
            return err
          }}
        />
      )}
      {dialog === 'join' && (
        <SingleFieldDialog
          title="Gabung lewat link" label="Link atau kode circle" placeholder="Tempel link yang dibagikan temanmu"
          submitLabel="Gabung" onClose={() => setDialog(null)}
          onSubmit={async (input) => {
            const err = await joinCircle(input)
            if (!err) toast.success('Berhasil bergabung ke circle')
            return err
          }}
        />
      )}
      {pending?.kind === 'rename' && (
        <SingleFieldDialog
          title="Ubah nama circle" label="Nama circle" placeholder="mis. Geng Kantor" submitLabel="Simpan"
          initialValue={pending.name} onClose={() => setPending(null)}
          onSubmit={async (name) => {
            const err = await renameCircle(pending.token, name)
            if (!err) toast.success(`Nama circle diubah menjadi "${name.trim()}"`)
            return err
          }}
        />
      )}
      {pending?.kind === 'forget' && (
        <ConfirmDialog
          title="Keluarkan dari daftar?" confirmLabel="Keluarkan"
          message={`Circle "${pending.name}" dihapus dari daftar di perangkat ini saja. Datanya tetap ada, dan kamu bisa bergabung lagi selama masih menyimpan linknya.`}
          onClose={() => setPending(null)}
          onConfirm={() => {
            forget(pending.token)
            toast.success(`Circle "${pending.name}" dikeluarkan dari daftar`)
            setPending(null)
          }}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          title="Hapus circle untuk semua orang?" confirmLabel="Hapus"
          message={`Circle "${pending.name}" tidak akan bisa dibuka lagi oleh siapa pun yang punya linknya.`}
          onClose={() => setPending(null)}
          onConfirm={async () => {
            const err = await deleteForEveryone(pending.token)
            if (err) toast.error(err)
            else toast.success(`Circle "${pending.name}" dihapus`)
            setPending(null)
          }}
        />
      )}
    </section>
  )
}
