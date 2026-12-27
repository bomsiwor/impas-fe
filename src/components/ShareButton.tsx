import { circleLink } from '../lib/route'
import { useToast } from '../store/useToast'

export function ShareButton({ token, name }: { token: string; name: string }) {
  const toast = useToast()

  const share = async () => {
    const url = circleLink(token)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `Impas: ${name}`, text: `Gabung circle "${name}" di Impas`, url })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return // pengguna membatalkan
        // share sheet gagal: jatuh ke salin
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link circle disalin')
    } catch {
      toast.error('Gagal menyalin link. Salin dari kolom alamat browser.')
    }
  }

  return (
    <button onClick={share}
      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6.5 9.5a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.6.6M9.5 6.5a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.6-.6" />
      </svg>
      Bagikan link
    </button>
  )
}
