import { useState, type FormEvent } from 'react'
import { useCircles } from '../store/useCircles'
import { inputClass } from './Field'

export function CircleList({ onSelect }: { onSelect: (id: string) => void }) {
  const { circles, createCircle, deleteCircle } = useCircles()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = createCircle(name)
    setError(err)
    if (!err) setName('')
  }

  return (
    <section>
      <form onSubmit={submit} className="mb-2 flex gap-2">
        <input aria-label="Nama circle" placeholder="Nama circle, mis. Geng Kantor" className={inputClass}
          value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          Buat circle
        </button>
      </form>
      {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}

      {circles.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">Belum ada circle. Buat satu untuk mulai mencatat.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {circles.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <button onClick={() => onSelect(c.id)}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left hover:border-indigo-400">
                <span className="font-medium text-slate-900">{c.name}</span>
                <span className="ml-2 text-sm text-slate-500">{c.members.length} anggota</span>
              </button>
              <button
                aria-label={`Hapus circle ${c.name}`}
                onClick={() => window.confirm(`Hapus circle "${c.name}" beserta semua catatannya?`) && deleteCircle(c.id)}
                className="px-2 text-sm text-red-600 hover:underline"
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
