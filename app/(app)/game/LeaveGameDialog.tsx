'use client'

import { useEffect, useRef } from 'react'
import { LogOut } from 'lucide-react'

// Konfirmasi keluar di tengah game. Default fokus ke "Lanjut Main" (aksi aman),
// Escape / klik latar = tetap main. Fokus dikembalikan ke elemen sebelumnya.
export default function LeaveGameDialog({
  onStay,
  onLeave,
}: {
  onStay: () => void
  onLeave: () => void
}) {
  const stayRef = useRef<HTMLButtonElement>(null)
  const leaveRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    stayRef.current?.focus()
    return () => previous?.focus?.()
  }, [])

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onStay()
      return
    }
    // Focus trap sederhana: hanya dua tombol di dalam dialog.
    if (e.key === 'Tab') {
      e.preventDefault()
      const next = document.activeElement === stayRef.current ? leaveRef.current : stayRef.current
      next?.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-sm sm:items-center"
      onClick={onStay}
      onKeyDown={onKeyDown}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-game-title"
        aria-describedby="leave-game-desc"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border border-zinc-700 bg-zinc-800 p-6 text-center shadow-2xl"
      >
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-danger">
          <LogOut size={22} aria-hidden />
        </span>
        <h2 id="leave-game-title" className="font-display text-xl font-extrabold text-zinc-100">
          Keluar dari game?
        </h2>
        <p id="leave-game-desc" className="mt-2 text-sm text-zinc-400">
          Skor dan XP game ini tidak akan disimpan. Waktu tetap berjalan selama kamu memilih.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            ref={stayRef}
            type="button"
            onClick={onStay}
            className="min-h-11 rounded-2xl border-b-4 border-brand-800 bg-brand-600 px-6 py-3 text-base font-black text-on-brand transition-all hover:bg-brand-700 active:translate-y-[2px] active:border-b-2 cursor-pointer"
          >
            Lanjut Main
          </button>
          <button
            ref={leaveRef}
            type="button"
            onClick={onLeave}
            className="min-h-11 rounded-2xl border border-zinc-700 px-6 py-3 text-sm font-bold text-danger transition-colors hover:bg-red-500/10 cursor-pointer"
          >
            Keluar
          </button>
        </div>
      </div>
    </div>
  )
}
