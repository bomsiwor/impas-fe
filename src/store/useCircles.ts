import { useContext } from 'react'
import { CirclesContext, type CirclesContextValue } from './circlesContext'

export function useCircles(): CirclesContextValue {
  const ctx = useContext(CirclesContext)
  if (!ctx) throw new Error('useCircles harus dipakai di dalam CirclesProvider')
  return ctx
}
