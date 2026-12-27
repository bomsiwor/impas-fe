import { useState, type FormEvent } from 'react'
import { isMemberUsed } from '../lib/circleOps'
import type { Circle, Member } from '../lib/types'
import { useCircleSessionContext } from '../store/useCircleSessionContext'
import { useToast } from '../store/useToast'
import { ConfirmDialog } from './ConfirmDialog'
import { Field, inputClass } from './Field'
import { Modal } from './Modal'
import { RowMenu } from './RowMenu'

function MemberRow({ circle, member }: { circle: Circle; member: Member }) {
  const { actions } = useCircleSessionContext()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(member.name)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)

  const run = async (call: () => Promise<string | null>, okMessage: string, onOk?: () => void) => {
    const err = await call()
    if (err) toast.error(err)
    else {
      toast.success(okMessage)
      onOk?.()
    }
  }

  const rename = async () => {
    setSaving(true)
    await run(() => actions.renameMember(member.id, name), 'Nama anggota diubah', () => setEditing(false))
    setSaving(false)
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
            <button disabled={saving} className="text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400" onClick={rename}>
              {saving ? 'Menyimpan…' : 'Simpan nama'}
            </button>
            <button disabled={saving} className="text-slate-500 hover:underline" onClick={() => { setEditing(false); setName(member.name) }}>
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
                    ? toast.error('Anggota sudah punya catatan, tidak bisa dihapus')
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
          onConfirm={async () => {
            await run(() => actions.removeMember(member.id), `Anggota "${member.name}" dihapus`)
            setConfirming(false)
          }}
        />
      )}
    </li>
  )
}

function AddMemberDialog({ onClose }: { onClose: () => void }) {
  const { actions } = useCircleSessionContext()
  const toast = useToast()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setPending(true)
    const err = await actions.addMember(name)
    if (err) {
      setError(err)
      setPending(false)
    } else {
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
          <button type="submit" disabled={pending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            {pending ? 'Menyimpan…' : 'Simpan'}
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
      {adding && <AddMemberDialog onClose={() => setAdding(false)} />}
    </div>
  )
}
