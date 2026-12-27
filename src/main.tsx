import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { MissingConfig } from './components/MissingConfig.tsx'
import { createServices } from './services.ts'

const services = createServices()

createRoot(document.getElementById('root')!).render(
  <StrictMode>{services ? <App services={services} /> : <MissingConfig />}</StrictMode>,
)
