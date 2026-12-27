import { useState, type FormEvent } from 'react'
import { addMember, isMemberUsed, removeMember, renameMember } from '../lib/circleOps'
import type { Circle, Member } from '../lib/types'
import { useCircles } from '../store/useCircles'
import { useToast } from '../store/useToast'
import { ConfirmDialog } from './ConfirmDialog'
import { Field, inputClass } from './Field'
import { Modal } from './Modal'
import { RowMenu } from './RowMenu'

function MemberRow({ circle, member }: { circle: Circle; member: Member }) {
  const { update } = useCircles()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(member.name)
  const [confirming, setConfirming] = useState(false)

  const run = (fn: (c: Circle) => Circle, okMessage: string, onOk?: () => void) => {
    const err = update(circle.id, fn)
    if (err) toast.error(err)
    else {
      toast.success(okMessage)
      onOk?.()
    }
  }

  return (
    <li className="flex items-center justify-between gap-2 py-2 text-sm">
      {editing ? (
        <input aria-label={`Nama baru ${member.name}`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      ) : (
        <span className="font-medium text-slate-800">{member.name}</span>
      )}
      <div className="flex shrink-0 gap-2">
        {editing ? (
          <>
            <button className="text-indigo-600 dark:text-indigo-400 hover:underline"
              onClick={() => run((c) => renameMember(c, member.id, name), 'Nama anggota diubah', () => setEditing(false))}>
              Simpan nama
            </button>
            <button className="text-slate-500 hover:underline" onClick={() => { setEditing(false); setName(member.name) }}>
              Batal
            </button>
          </>
        ) : (
          <RowMenu
            label={member.name}
            items={[
              { label: 'Ubah nama', onSelect: () => setEditing(true) },
              {
                label: 'Hapus',
                danger: true,
                // Anggota yang sudah punya catatan tidak bisa dihapus: beri tahu langsung, tanpa konfirmasi.
                onSelect: () =>
                  isMemberUsed(circle, member.id)
                    ? run((c) => removeMember(c, member.id), '')
                    : setConfirming(true),
              },
            ]}
          />
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title="Hapus anggota?"
          message={`Anggota "${member.name}" akan dihapus dari circle ini.`}
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            run((c) => removeMember(c, member.id), `Anggota "${member.name}" dihapus`)
            setConfirming(false)
          }}
        />
      )}
    </li>
  )
}

function AddMemberDialog({ circle, onClose }: { circle: Circle; onClose: () => void }) {
  const { update } = useCircles()
  const toast = useToast()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = update(circle.id, (c) => addMember(c, name))
    if (err) setError(err)
    else {
      toast.success(`Anggota "${name.trim()}" ditambahkan`)
      onClose()
    }
  }

  return (
    <Modal title="Tambah anggota" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Nama anggota">
          {(id) => (
            <input id={id} autoFocus placeholder="mis. Budi" className={inputClass}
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

export function MemberManager({ circle }: { circle: Circle }) {
  const [adding, setAdding] = useState(false)

  return (
    <div>
      <button onClick={() => setAdding(true)}
        className="mb-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        Tambah anggota
      </button>
      {circle.members.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada anggota.</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {circle.members.map((m) => <MemberRow key={m.id} circle={circle} member={m} />)}
        </ul>
      )}
      {adding && <AddMemberDialog circle={circle} onClose={() => setAdding(false)} />}
    </div>
  )
}
