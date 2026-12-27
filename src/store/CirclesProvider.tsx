import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiError, type CircleSummary } from '../lib/api/types'
import { addSaved, loadSaved, parseToken, removeSaved, saveSaved, type SavedCircle } from '../lib/devices'
import { messageOf } from '../lib/errors'
import { circleHash } from '../lib/route'
import { navigate } from '../lib/useRoute'
import { CirclesContext, type CirclesContextValue } from './circlesContext'
import { useServices } from './useServices'

export function CirclesProvider({ children }: { children: ReactNode }) {
  const { api } = useServices()
  const [saved, setSaved] = useState<SavedCircle[]>(loadSaved)
  const [summaries, setSummaries] = useState<Record<string, CircleSummary | undefined>>({})
  const [loading, setLoading] = useState(saved.length > 0)
  const [loadError, setLoadError] = useState(false)

  // Ref agar refreshSummaries stabil tetapi selalu memakai daftar terbaru.
  const savedRef = useRef(saved)
  useEffect(() => {
    savedRef.current = saved
    saveSaved(saved)
  }, [saved])

  const refresh = useCallback(
    async (list: SavedCircle[]) => {
      if (list.length === 0) {
        setSummaries({})
        setLoading(false)
        return
      }
      try {
        const rows = await api.listCircles(list.map((s) => s.token))
        setSummaries(Object.fromEntries(rows.map((r) => [r.token, r])))
        setLoadError(false)
      } catch {
        setLoadError(true) // ringkasan lama tetap ditampilkan
      } finally {
        setLoading(false)
      }
    },
    [api],
  )

  // Ditunda satu tick: menghindari setState sinkron di dalam effect.
  useEffect(() => {
    const t = window.setTimeout(() => void refresh(saved), 0)
    return () => window.clearTimeout(t)
  }, [saved, refresh])

  const refreshSummaries = useCallback(() => refresh(savedRef.current), [refresh])

  const createCircle = useCallback(
    async (name: string) => {
      try {
        const c = await api.createCircle(name)
        setSaved((prev) => addSaved(prev, { token: c.accessToken, adminToken: c.adminToken }))
        navigate(circleHash(c.accessToken))
        return null
      } catch (e) {
        return messageOf(e)
      }
    },
    [api],
  )

  const joinCircle = useCallback(
    async (input: string) => {
      const token = parseToken(input)
      if (!token) return 'Link atau kode circle tidak valid'
      try {
        await api.getCircle(token)
        setSaved((prev) => addSaved(prev, { token }))
        navigate(circleHash(token))
        return null
      } catch (e) {
        return e instanceof ApiError && e.code === 'not_found'
          ? 'Circle tidak ditemukan atau sudah dihapus'
          : messageOf(e)
      }
    },
    [api],
  )

  const rememberCircle = useCallback((token: string) => {
    setSaved((prev) => (prev.some((s) => s.token === token) ? prev : addSaved(prev, { token })))
  }, [])

  const renameCircle = useCallback(
    async (token: string, name: string) => {
      try {
        const c = await api.renameCircle(token, name)
        setSummaries((prev) => {
          const old = prev[token]
          return old ? { ...prev, [token]: { ...old, name: c.name } } : prev
        })
        return null
      } catch (e) {
        return messageOf(e)
      }
    },
    [api],
  )

  const forget = useCallback((token: string) => setSaved((prev) => removeSaved(prev, token)), [])

  const deleteForEveryone = useCallback(
    async (token: string) => {
      const admin = saved.find((s) => s.token === token)?.adminToken
      if (!admin) return 'Hanya pembuat circle yang bisa menghapusnya untuk semua orang'
      try {
        await api.deleteCircle(admin)
        setSaved((prev) => removeSaved(prev, token))
        return null
      } catch (e) {
        return messageOf(e)
      }
    },
    [api, saved],
  )

  const value = useMemo<CirclesContextValue>(
    () => ({
      saved,
      summaries,
      loading,
      loadError,
      createCircle,
      joinCircle,
      rememberCircle,
      renameCircle,
      forget,
      deleteForEveryone,
      refreshSummaries,
    }),
    [saved, summaries, loading, loadError, createCircle, joinCircle, rememberCircle, renameCircle, forget, deleteForEveryone, refreshSummaries],
  )

  return <CirclesContext.Provider value={value}>{children}</CirclesContext.Provider>
}
