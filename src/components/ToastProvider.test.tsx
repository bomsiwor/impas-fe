import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useToast } from '../store/useToast'
import { ToastProvider } from './ToastProvider'

function Buttons() {
  const toast = useToast()
  return (
    <>
      <button onClick={() => toast.success('Berhasil')}>ok</button>
      <button onClick={() => toast.error('Gagal')}>fail</button>
    </>
  )
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('ToastProvider', () => {
  it('sukses hilang otomatis setelah 3 detik, error setelah 5 detik', () => {
    vi.useFakeTimers()
    render(<ToastProvider><Buttons /></ToastProvider>)

    act(() => screen.getByText('ok').click())
    act(() => screen.getByText('fail').click())
    expect(screen.getByRole('status').textContent).toContain('Berhasil')
    expect(screen.getByRole('alert').textContent).toContain('Gagal')

    act(() => { vi.advanceTimersByTime(3100) })
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('alert')).toBeTruthy()

    act(() => { vi.advanceTimersByTime(2000) })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('bisa ditutup manual dan dibatasi maksimal 4 toast', () => {
    render(<ToastProvider><Buttons /></ToastProvider>)
    act(() => screen.getByText('ok').click())
    act(() => screen.getByRole('button', { name: 'Tutup notifikasi' }).click())
    expect(screen.queryByRole('status')).toBeNull()

    for (let i = 0; i < 6; i++) act(() => screen.getByText('ok').click())
    expect(screen.getAllByRole('status')).toHaveLength(4)
  })

  it('useToast di luar provider melempar error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Buttons />)).toThrow('ToastProvider')
    spy.mockRestore()
  })
})
