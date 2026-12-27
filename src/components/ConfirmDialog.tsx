import { useState } from 'react'
import { Modal } from './Modal'

type Props = {
  title: string
  message: string
  confirmLabel?: string
  /** Boleh async; tombol dinonaktifkan selama berjalan. Dialog ditutup oleh pemanggil. */
  onConfirm: () => void | Promise<void>
  onClose: () => void
}

export function ConfirmDialog({ title, message, confirmLabel = 'Hapus', onConfirm, onClose }: Props) {
  const [pending, setPending] = useState(false)

  const confirm = async () => {
    setPending(true)
    try {
      await onConfirm()
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-sm text-slate-600">{message}</p>
      <div className="flex justify-end gap-2">
        {/* Fokus awal di Batal agar Enter tidak langsung menghapus. */}
        <button type="button" autoFocus onClick={onClose} disabled={pending}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50">
          Batal
        </button>
        <button type="button" onClick={confirm} disabled={pending}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
          {pending ? 'Memproses…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
