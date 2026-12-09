'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Flame, X } from 'lucide-react'
import { WIB_OFFSET_MS } from '@/lib/streak'

/**
 * Banner pengingat belajar in-app. Server sudah memastikan syarat statis
 * (reminder aktif, streak > 0, belum belajar hari ini). Client hanya menambah
 * syarat waktu: sudah lewat jam pengingat (WIB). Bisa ditutup sekali per sesi.
 */
export default function ReminderBanner({
  reminderHour,
  streak,
}: {
  reminderHour: number
  streak: number
}) {
  // null saat SSR → hindari hydration mismatch; diisi setelah mount.
  const [visible, setVisible] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const nowWib = new Date(Date.now() + WIB_OFFSET_MS)
      const currentHourWib = nowWib.getUTCHours()
      setVisible(currentHourWib >= reminderHour)
    })
    return () => cancelAnimationFrame(rafId)
  }, [reminderHour])

  if (!visible || dismissed) return null

  return (
    <div
      role="status"
      className="relative flex items-center gap-3 rounded-2xl border border-streak/30 bg-streak/10 px-4 py-3"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-streak/15 text-streak">
        <Flame size={18} aria-hidden className="fill-streak" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-zinc-100">
          Jaga streak {streak} hari-mu!
        </p>
        <p className="text-xs text-zinc-400">
          Kamu belum belajar hari ini. Selesaikan satu lesson sebelum tengah malam.
        </p>
      </div>
      <Link
        href="/learn"
        className="shrink-0 rounded-xl border-b-2 border-black/25 bg-streak px-3 py-1.5 text-xs font-black text-on-streak transition-colors hover:brightness-110"
      >
        Belajar
      </Link>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Tutup pengingat"
        className="shrink-0 rounded-lg p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-300 cursor-pointer"
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
