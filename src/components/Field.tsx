import { useId, type ReactNode } from 'react'

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none'

export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="mb-3">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children(id)}
    </div>
  )
}
