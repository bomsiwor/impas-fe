import { AmbientBackground } from './components/AmbientBackground'
import { CircleDetail } from './components/CircleDetail'
import { CircleList } from './components/CircleList'
import { ThemeToggle } from './components/ThemeToggle'
import { ToastProvider } from './components/ToastProvider'
import { navigate, useRoute } from './lib/useRoute'
import { CircleSessionProvider } from './store/CircleSessionProvider'
import { CirclesProvider } from './store/CirclesProvider'
import { ServicesContext, type Services } from './store/servicesContext'

function Shell() {
  const route = useRoute()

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
        {route.name === 'circle' ? (
          <CircleSessionProvider key={route.token} token={route.token}>
            <CircleDetail onBack={() => navigate('#/')} />
          </CircleSessionProvider>
        ) : (
          <CircleList />
        )}
      </main>
      <footer className="mt-12 text-center text-xs text-slate-400">Created by Bomsiwor</footer>
    </div>
  )
}

export default function App({ services }: { services: Services }) {
  return (
    <ServicesContext.Provider value={services}>
      <ToastProvider>
        <CirclesProvider>
          <Shell />
        </CirclesProvider>
      </ToastProvider>
    </ServicesContext.Provider>
  )
}
