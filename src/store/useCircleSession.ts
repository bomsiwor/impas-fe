import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../lib/api/types'
import { messageOf } from '../lib/errors'
import type { RealtimeSession } from '../lib/realtime/types'
import type { Circle, EntryDraft } from '../lib/types'
import { validateDraft } from '../lib/validate'
import type { Viewer } from '../lib/viewer'
import type { CircleActions, CircleSession, SessionStatus } from './circleSessionContext'
import { useServices } from './useServices'

export const POLL_INTERVAL_MS = 30_000

/**
 * Sesi satu circle: mengambil data, menjaganya tetap segar (polling, fokus tab, sinyal
 * Realtime), menyajikan presence, dan menyediakan aksi mutasi. Pasang dengan `key={token}`
 * agar state ter-reset saat berpindah circle.
 */
export function useCircleSession(token: string): CircleSession {
  const { api, realtime, viewer } = useServices()
  const [circle, setCircle] = useState<Circle | null>(null)
  const [status, setStatus] = useState<SessionStatus>('loading')
  const [stale, setStale] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [viewers, setViewers] = useState<Viewer[]>([])

  // `seq` mencegah respons lama menimpa data yang lebih baru (mis. fetch yang lambat
  // selesai setelah snapshot dari mutasi).
  const seq = useRef(0)
  const applied = useRef(0)
  const inflight = useRef(false)
  const queued = useRef(false)
  const hasData = useRef(false)
  const rt = useRef<RealtimeSession | null>(null)

  const apply = useCallback((reqSeq: number, next: Circle) => {
    if (reqSeq < applied.current) return
    applied.current = reqSeq
    hasData.current = true
    setCircle(next)
    setStatus('ready')
    setStale(false)
    setLastUpdated(new Date())
  }, [])

  const onFailure = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.code === 'not_found') {
      setStatus('notFound')
    } else if (hasData.current) {
      setStale(true)
    } else {
      setStatus('error')
    }
  }, [])

  const refresh = useCallback(async () => {
    if (inflight.current) {
      queued.current = true // jalankan satu putaran lagi setelah yang berjalan selesai
      return
    }
    inflight.current = true
    setRefreshing(true)
    try {
      do {
        queued.current = false
        const reqSeq = ++seq.current
        try {
          apply(reqSeq, await api.getCircle(token))
        } catch (e) {
          onFailure(e)
        }
      } while (queued.current)
    } finally {
      inflight.current = false
      setRefreshing(false)
    }
  }, [api, token, apply, onFailure])

  // Ditunda satu tick: menghindari setState sinkron di dalam effect, dan fetch ganda saat StrictMode.
  useEffect(() => {
    const t = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(t)
  }, [refresh])

  // Cadangan bila Realtime putus: polling berkala dan refetch saat tab kembali terlihat.
  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const id = window.setInterval(refreshIfVisible, POLL_INTERVAL_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)
    window.addEventListener('focus', refreshIfVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', refreshIfVisible)
      window.removeEventListener('focus', refreshIfVisible)
    }
  }, [refresh])

  // Presence + sinyal perubahan, begitu id circle diketahui.
  const circleId = circle?.id
  useEffect(() => {
    if (!circleId) return
    const session = realtime.join(circleId, viewer, {
      onViewers: setViewers,
      onChanged: () => void refresh(),
    })
    rt.current = session
    return () => {
      session.leave()
      rt.current = null
    }
  }, [circleId, realtime, viewer, refresh])

  const run = useCallback(
    async (call: () => Promise<Circle>): Promise<string | null> => {
      const reqSeq = ++seq.current
      try {
        apply(reqSeq, await call())
        rt.current?.notifyChanged()
        return null
      } catch (e) {
        if (e instanceof ApiError && e.code === 'not_found') setStatus('notFound')
        return messageOf(e)
      }
    },
    [apply],
  )

  const actions = useMemo<CircleActions>(() => {
    // Validasi cepat di klien; server memvalidasi ulang.
    const checked = (draft: EntryDraft, go: () => Promise<Circle>) => {
      const err = circle ? validateDraft(circle, draft) : null
      return err ? Promise.resolve(err) : run(go)
    }
    return {
      renameCircle: (name) => run(() => api.renameCircle(token, name)),
      addMember: (name) => run(() => api.addMember(token, name)),
      renameMember: (id, name) => run(() => api.renameMember(token, id, name)),
      removeMember: (id) => run(() => api.removeMember(token, id)),
      addEntry: (draft) => checked(draft, () => api.addEntry(token, draft)),
      updateEntry: (id, draft) => checked(draft, () => api.updateEntry(token, id, draft)),
      removeEntry: (id) => run(() => api.removeEntry(token, id)),
    }
  }, [api, token, circle, run])

  return { token, status, circle, stale, refreshing, lastUpdated, refresh, viewers, me: viewer, actions }
}
