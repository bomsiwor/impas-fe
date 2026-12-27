import { describe, expect, it } from 'vitest'
import { circleHash, circleLink, parseRoute } from './route'

describe('route', () => {
  it('mengurai hash menjadi daftar atau circle', () => {
    expect(parseRoute('')).toEqual({ name: 'list' })
    expect(parseRoute('#/')).toEqual({ name: 'list' })
    expect(parseRoute('#/c/abc_DEF-123')).toEqual({ name: 'circle', token: 'abc_DEF-123' })
    expect(parseRoute('#/c/abc/')).toEqual({ name: 'circle', token: 'abc' })
    expect(parseRoute('#/c/')).toEqual({ name: 'list' })
    expect(parseRoute('#/x/abc')).toEqual({ name: 'list' })
  })

  it('membangun link yang bisa dibagikan', () => {
    expect(circleHash('tok')).toBe('#/c/tok')
    expect(circleLink('tok', { origin: 'https://impas.app', pathname: '/' })).toBe('https://impas.app/#/c/tok')
  })
})
