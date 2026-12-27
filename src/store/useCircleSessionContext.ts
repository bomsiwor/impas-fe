import { useContext } from 'react'
import { CircleSessionContext, type CircleSession } from './circleSessionContext'

export function useCircleSessionContext(): CircleSession {
  const ctx = useContext(CircleSessionContext)
  if (!ctx) throw new Error('Harus dipakai di dalam CircleSessionProvider')
  return ctx
}
