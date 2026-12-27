import { beforeEach, describe, expect, it } from 'vitest'
import { addMember, newCircle } from './circleOps'
import { loadCircles, removeCircle, saveCircle } from './storage'

beforeEach(() => localStorage.clear())

describe('storage', () => {
  it('menyimpan, memuat (urut nama), dan menghapus circle', () => {
    const b = addMember(newCircle('Bravo'), 'Ani')
    const a = newCircle('Alpha')
    saveCircle(b)
    saveCircle(a)
    const { circles, errors } = loadCircles()
    expect(errors).toEqual([])
    expect(circles.map((c) => c.name)).toEqual(['Alpha', 'Bravo'])
    expect(circles[1].members[0].name).toBe('Ani')

    removeCircle(a.id)
    expect(loadCircles().circles.map((c) => c.name)).toEqual(['Bravo'])
  })

  it('data rusak dilewati, dilaporkan, dan tidak ditimpa', () => {
    localStorage.setItem('impas:v1:circle:bad', '{not json')
    localStorage.setItem('impas:v1:circle:weird', JSON.stringify({ foo: 1 }))
    localStorage.setItem('lain:key', 'abaikan')
    saveCircle(newCircle('Ok'))
    const { circles, errors } = loadCircles()
    expect(circles).toHaveLength(1)
    expect(errors).toHaveLength(2)
    expect(localStorage.getItem('impas:v1:circle:bad')).toBe('{not json')
  })
})
