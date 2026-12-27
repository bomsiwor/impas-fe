/**
 * Gradasi latar dekoratif di dua sudut. Tidak bisa diklik, tidak dibaca pembaca layar,
 * dan statis bila pengguna memilih reduced-motion.
 */
export function AmbientBackground() {
  return (
    <div aria-hidden="true" data-testid="ambient-background"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="ambient-a absolute -left-48 -top-48 h-[34rem] w-[34rem] animate-drift-a rounded-full motion-reduce:animate-none" />
      <div className="ambient-b absolute -bottom-56 -right-48 h-[38rem] w-[38rem] animate-drift-b rounded-full motion-reduce:animate-none" />
    </div>
  )
}
