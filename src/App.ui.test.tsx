import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { loadSaved } from './lib/devices'
import { makeServices, openCircle, renderApp, seedCircle, setupCleanEnvironment } from './test/harness'

setupCleanEnvironment()

describe('tab geser', () => {
  it('ARIA, arah slide sesuai urutan, dan navigasi keyboard', async () => {
    const user = userEvent.setup()
    const s = makeServices()
    await seedCircle(s)
    renderApp(s)
    await openCircle(user)

    const tablist = screen.getByRole('tablist')
    const tab = (name: string) => within(tablist).getByRole('tab', { name })
    const selected = () =>
      within(tablist).getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true')?.textContent

    expect(selected()).toBe('Ringkasan')
    expect(screen.getByTestId('tab-indicator')).toBeTruthy()
    expect(screen.getByRole('tabpanel').className).not.toContain('animate-slide') // tanpa animasi saat pertama tampil

    await user.click(tab('Riwayat')) // maju → konten masuk dari kanan
    expect(selected()).toBe('Riwayat')
    expect(screen.getByRole('tabpanel').className).toContain('animate-slide-in-right')
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(tab('Riwayat').id)

    await user.click(tab('Ringkasan')) // mundur → dari kiri
    expect(screen.getByRole('tabpanel').className).toContain('animate-slide-in-left')

    tab('Ringkasan').focus()
    await user.keyboard('{ArrowRight}')
    expect(selected()).toBe('Riwayat')
    expect(document.activeElement).toBe(tab('Riwayat'))
    await user.keyboard('{End}')
    expect(selected()).toBe('Anggota')
    await user.keyboard('{ArrowRight}') // berputar ke awal
    expect(selected()).toBe('Ringkasan')
    await user.keyboard('{ArrowLeft}') // berputar ke akhir
    expect(selected()).toBe('Anggota')
    await user.keyboard('{Home}')
    expect(selected()).toBe('Ringkasan')
  })
})

describe('tema', () => {
  it('gelap menambah class dark, tersimpan, dan bisa kembali ke terang/sistem', async () => {
    const user = userEvent.setup()
    renderApp(makeServices())
    const html = document.documentElement
    const group = screen.getByRole('radiogroup', { name: 'Tema' })
    expect(within(group).getByRole('radio', { name: 'Sistem' }).getAttribute('aria-checked')).toBe('true')

    await user.click(within(group).getByRole('radio', { name: 'Gelap' }))
    expect(html.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('impas:theme')).toBe('dark')

    await user.click(within(group).getByRole('radio', { name: 'Terang' }))
    expect(html.classList.contains('dark')).toBe(false)
    expect(localStorage.getItem('impas:theme')).toBe('light')

    await user.click(within(group).getByRole('radio', { name: 'Sistem' }))
    expect(localStorage.getItem('impas:theme')).toBeNull()
  })

  it('kontrol tema berupa tiga ikon (sistem, terang, gelap) dengan penanda aktif yang bergeser', async () => {
    const user = userEvent.setup()
    renderApp(makeServices())
    const group = screen.getByRole('radiogroup', { name: 'Tema' })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual(['Sistem', 'Terang', 'Gelap'])
    expect(radios.every((r) => r.textContent === '' && r.querySelector('svg'))).toBe(true) // hanya ikon
    const thumb = screen.getByTestId('theme-thumb')
    expect(thumb.style.transform).toBe('translateX(0%)')
    await user.click(radios[1])
    expect(thumb.style.transform).toBe('translateX(100%)')
    await user.click(radios[2])
    expect(thumb.style.transform).toBe('translateX(200%)')
  })

  it('tema tersimpan diterapkan saat dibuka dan tidak dianggap sebagai circle', () => {
    localStorage.setItem('impas:theme', 'dark')
    renderApp(makeServices())
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(loadSaved()).toEqual([])
    expect(screen.getByTestId('empty-state')).toBeTruthy()
  })
})

describe('tampilan umum', () => {
  it('gradasi latar bersifat dekoratif: tidak bisa diklik dan disembunyikan dari pembaca layar', () => {
    renderApp(makeServices())
    const bg = screen.getByTestId('ambient-background')
    expect(bg.getAttribute('aria-hidden')).toBe('true')
    expect(bg.className).toContain('pointer-events-none')
  })

  it('menampilkan watermark di footer', () => {
    renderApp(makeServices())
    expect(within(screen.getByRole('contentinfo')).getByText('Created by Bomsiwor')).toBeTruthy()
  })
})
