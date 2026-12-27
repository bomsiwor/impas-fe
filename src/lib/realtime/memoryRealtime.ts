import type { Viewer } from '../viewer'
import type { CircleRealtime, RealtimeHandlers, RealtimeSession } from './types'

type Member = { me: Viewer; handlers: RealtimeHandlers }

/** Hub in-memory: beberapa "klien" di satu proses saling melihat, seperti kanal Realtime. */
export function createMemoryRealtime(): CircleRealtime {
  const rooms = new Map<string, Set<Member>>()

  const emitViewers = (room: Set<Member>) => {
    // Kunci presence = id perangkat: dua tab di perangkat yang sama dihitung satu orang.
    const byId = new Map<string, Viewer>()
    for (const m of room) byId.set(m.me.id, m.me)
    const viewers = [...byId.values()]
    for (const m of room) m.handlers.onViewers(viewers)
  }

  return {
    join(circleId, me, handlers): RealtimeSession {
      const room = rooms.get(circleId) ?? new Set<Member>()
      rooms.set(circleId, room)
      const self: Member = { me, handlers }
      room.add(self)
      emitViewers(room)
      return {
        notifyChanged() {
          for (const m of room) if (m !== self) m.handlers.onChanged()
        },
        leave() {
          if (!room.delete(self)) return
          if (room.size === 0) rooms.delete(circleId)
          else emitViewers(room)
        },
      }
    },
  }
}
