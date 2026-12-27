import { useState } from 'react'
import { AmbientBackground } from './components/AmbientBackground'
import { CircleDetail } from './components/CircleDetail'
import { CircleList } from './components/CircleList'
import { ThemeToggle } from './components/ThemeToggle'
import { ToastProvider } from './components/ToastProvider'
import { CirclesProvider } from './store/CirclesProvider'
import { useCircles } from './store/useCircles'

function Shell() {
  const { errors } = useCircles()
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-8">
      <AmbientBackground />
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Impas</h1>
          <p className="text-sm text-slate-500">Catat hutang lebih gampang</p>
        </div>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 flex-col">
        {errors.map((e) => (
          <p key={e} role="alert" className="mb-3 rounded-lg bg-red-50 dark:bg-red-950 px-3 py-2 text-sm text-red-700 dark:text-red-300">{e}</p>
        ))}
        {selected ? <CircleDetail circleId={selected} onBack={() => setSelected(null)} /> : <CircleList onSelect={setSelected} />}
      </main>
      <footer className="mt-12 text-center text-xs text-slate-400">Created by Bomsiwor</footer>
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
