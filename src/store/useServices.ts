import { useContext } from 'react'
import { ServicesContext, type Services } from './servicesContext'

export function useServices(): Services {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices harus dipakai di dalam ServicesContext')
  return ctx
}
