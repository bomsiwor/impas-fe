import { useEffect, type ReactNode } from 'react'
import { CircleSessionContext } from './circleSessionContext'
import { useCircles } from './useCircles'
import { useCircleSession } from './useCircleSession'

/** Pasang dengan key={token}. Circle diingat di perangkat hanya setelah server memvalidasi tokennya. */
export function CircleSessionProvider({ token, children }: { token: string; children: ReactNode }) {
  const session = useCircleSession(token)
  const { rememberCircle } = useCircles()

  useEffect(() => {
    if (session.status === 'ready') rememberCircle(token)
  }, [session.status, token, rememberCircle])

  return <CircleSessionContext.Provider value={session}>{children}</CircleSessionContext.Provider>
}
