import { describe, expect, it, vi } from 'vitest'
import type { Viewer } from '../viewer'
import { createMemoryRealtime } from './memoryRealtime'

const v = (id: string): Viewer => ({ id, name: `N-${id}`, color: '#000000' })
const handlers = () => ({ onViewers: vi.fn(), onChanged: vi.fn() })
const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0] as Viewer[]

describe('memoryRealtime', () => {
  it('presence: bergabung dan keluar memperbarui semua peserta', () => {
    const rt = createMemoryRealtime()
    const a = handlers()
    const b = handlers()
    const sa = rt.join('c1', v('a'), a)
    expect(last(a.onViewers).map((x) => x.id)).toEqual(['a'])
    const sb = rt.join('c1', v('b'), b)
    expect(last(a.onViewers).map((x) => x.id)).toEqual(['a', 'b'])
    expect(last(b.onViewers).map((x) => x.id)).toEqual(['a', 'b'])
    sb.leave()
    expect(last(a.onViewers).map((x) => x.id)).toEqual(['a'])
    sa.leave()
  })

  it('dua tab di perangkat yang sama dihitung satu orang', () => {
    const rt = createMemoryRealtime()
    const a = handlers()
    rt.join('c1', v('a'), a)
    rt.join('c1', v('a'), handlers()) // tab kedua, perangkat sama
    expect(last(a.onViewers)).toHaveLength(1)
  })

  it('kanal terpisah per circle', () => {
    const rt = createMemoryRealtime()
    const a = handlers()
    rt.join('c1', v('a'), a)
    rt.join('c2', v('b'), handlers())
    expect(last(a.onViewers).map((x) => x.id)).toEqual(['a'])
  })

  it('notifyChanged memberi tahu yang lain, bukan diri sendiri', () => {
    const rt = createMemoryRealtime()
    const a = handlers()
    const b = handlers()
    const sa = rt.join('c1', v('a'), a)
    rt.join('c1', v('b'), b)
    sa.notifyChanged()
    expect(b.onChanged).toHaveBeenCalledTimes(1)
    expect(a.onChanged).not.toHaveBeenCalled()
  })
})
