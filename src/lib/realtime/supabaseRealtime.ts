import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import type { Viewer } from '../viewer'
import type { CircleRealtime, RealtimeHandlers, RealtimeSession } from './types'

/**
 * Kanal `circle:<id>` (id hanya diketahui pemegang link). Presence untuk "siapa yang melihat",
 * broadcast `changed` untuk memberi tahu klien lain agar mengambil ulang data.
 */
export function createSupabaseRealtime(client: SupabaseClient): CircleRealtime {
  return {
    join(circleId, me, handlers: RealtimeHandlers): RealtimeSession {
      const channel: RealtimeChannel = client.channel(`circle:${circleId}`, {
        config: { presence: { key: me.id }, broadcast: { self: false } },
      })

      channel
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState<Viewer>()
          const viewers = Object.values(state)
            .map((metas) => metas[0])
            .filter((v): v is Viewer & { presence_ref: string } => Boolean(v))
            .map(({ id, name, color }) => ({ id, name, color }))
          handlers.onViewers(viewers)
        })
        .on('broadcast', { event: 'changed' }, () => handlers.onChanged())
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') void channel.track(me)
        })

      return {
        notifyChanged() {
          void channel.send({ type: 'broadcast', event: 'changed', payload: {} })
        },
        leave() {
          void client.removeChannel(channel)
        },
      }
    },
  }
}
