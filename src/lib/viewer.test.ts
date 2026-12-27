import { beforeEach, describe, expect, it } from 'vitest'
import { generateViewer, initialOf, loadViewer } from './viewer'

beforeEach(() => localStorage.clear())

describe('viewer', () => {
  it('membuat nama hewan + sifat dan warna secara deterministik dengan rand tertentu', () => {
    const v = generateViewer(() => 0, 'id-1')
    expect(v).toEqual({ id: 'id-1', name: 'Kucing Ceria', color: '#6366f1' })
  })

  it('selalu menghasilkan dua kata dan warna heksadesimal', () => {
    for (let i = 0; i < 50; i++) {
      const v = generateViewer()
      expect(v.name.split(' ').length).toBeGreaterThanOrEqual(2)
      expect(v.color).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('identitas dibuat sekali per perangkat lalu diingat', () => {
    const first = loadViewer()
    expect(loadViewer()).toEqual(first)
    expect(JSON.parse(localStorage.getItem('impas:viewer') ?? '{}')).toEqual(first)
  })

  it('data rusak diganti identitas baru', () => {
    localStorage.setItem('impas:viewer', '{rusak')
    expect(loadViewer().id).toBeTruthy()
  })

  it('initialOf mengambil huruf pertama kapital', () => {
    expect(initialOf('kucing ceria')).toBe('K')
  })
})
