import { useState } from 'react'
import { CircleDetail } from './components/CircleDetail'
import { CircleList } from './components/CircleList'
import { ToastProvider } from './components/ToastProvider'
import { CirclesProvider } from './store/CirclesProvider'
import { useCircles } from './store/useCircles'

function Shell() {
  const { errors } = useCircles()
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <div className="mx-auto min-h-screen max-w-2xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Impas</h1>
        <p className="text-sm text-slate-500">Catat hutang teman, impaskan sekaligus.</p>
      </header>
      {errors.map((e) => (
        <p key={e} role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{e}</p>
      ))}
      {selected ? <CircleDetail circleId={selected} onBack={() => setSelected(null)} /> : <CircleList onSelect={setSelected} />}
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <CirclesProvider>
        <Shell />
      </CirclesProvider>
    </ToastProvider>
  )
}
