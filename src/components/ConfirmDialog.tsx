import { Modal } from './Modal'

type Props = {
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ title, message, confirmLabel = 'Hapus', onConfirm, onClose }: Props) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-sm text-slate-600">{message}</p>
      <div className="flex justify-end gap-2">
        {/* Fokus awal di Batal agar Enter tidak langsung menghapus. */}
        <button type="button" autoFocus onClick={onClose}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
          Batal
        </button>
        <button type="button" onClick={onConfirm}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
