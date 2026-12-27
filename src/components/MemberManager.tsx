import { useState } from 'react'
import { addMember, removeMember, renameMember } from '../lib/circleOps'
import type { Circle, Member } from '../lib/types'
import { useCircles } from '../store/useCircles'
import { inputClass } from './Field'

function MemberRow({ circle, member }: { circle: Circle; member: Member }) {
  const { update } = useCircles()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(member.name)
  const [error, setError] = useState<string | null>(null)

  const run = (fn: (c: Circle) => Circle, onOk?: () => void) => {
    const err = update(circle.id, fn)
    setError(err)
    if (!err) onOk?.()
  }

  return (
    <li className="py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        {editing ? (
          <input aria-label={`Nama baru ${member.name}`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        ) : (
          <span className="font-medium text-slate-800">{member.name}</span>
        )}
        <div className="flex shrink-0 gap-2">
          {editing ? (
            <>
              <button className="text-indigo-600 hover:underline"
                onClick={() => run((c) => renameMember(c, member.id, name), () => setEditing(false))}>
                Simpan nama
              </button>
              <button className="text-slate-500 hover:underline" onClick={() => { setEditing(false); setName(member.name); setError(null) }}>
                Batal
              </button>
            </>
          ) : (
            <>
              <button className="text-indigo-600 hover:underline" onClick={() => setEditing(true)}>Ubah nama</button>
              <button className="text-red-600 hover:underline" onClick={() => run((c) => removeMember(c, member.id))}>Hapus</button>
            </>
          )}
        </div>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </li>
  )
}

export function MemberManager({ circle }: { circle: Circle }) {
  const { update } = useCircles()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const err = update(circle.id, (c) => addMember(c, name))
    setError(err)
    if (!err) setName('')
  }

  return (
    <div>
      <form onSubmit={add} className="mb-3 flex gap-2">
        <input aria-label="Nama anggota" placeholder="Nama anggota" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Tambah anggota
        </button>
      </form>
      {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}
      {circle.members.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada anggota.</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {circle.members.map((m) => <MemberRow key={m.id} circle={circle} member={m} />)}
        </ul>
      )}
    </div>
  )
}
