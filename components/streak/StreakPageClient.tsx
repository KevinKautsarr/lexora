'use client'

import { Flame } from 'lucide-react'
import Mascot from '@/components/Mascot'
import { isGoalMetToday } from '@/lib/streak'
import StreakCalendar from './StreakCalendar'

type TopStreakUser = {
  id: string
  name: string | null
  streak: number
  image: string | null
}

type StreakPageClientProps = {
  currentUserId: string
  user: {
    xp: number
    streak: number
    longestStreak: number
    lastActivityDate: Date | null
    startLevelOrder: number
    division: string
    streakFreezes: number
  }
  completedDates: string[]
  currentLevel: string
  accuracyPercent: string
  topStreaks: TopStreakUser[]
}

export default function StreakPageClient({
  currentUserId,
  user,
  completedDates,
  currentLevel,
  accuracyPercent,
  topStreaks,
}: StreakPageClientProps) {
  // Streak "berisiko" = punya streak berjalan tapi belum belajar hari ini →
  // Lexi tampil pose 'streak-danger' (mengantuk/khawatir). Kalau aman atau
  // belum mulai, pakai pose 'streak-keeper' (ceria dengan api).
  const activeToday = isGoalMetToday(user.lastActivityDate, new Date())
  const isInDanger = user.streak > 0 && !activeToday
  // Berisiko → mengantuk; sudah belajar hari ini → jempol; belum mulai → penjaga api.
  const mascotPose = isInDanger ? 'streak-danger' : 'streak-keeper'

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-6 px-2 sm:px-4">
      {/* ── Grid 2 Kolom Responsif — items-stretch agar kedua panel sama tinggi
          (di desktop). Di mobile (grid-cols-1) tetap menumpuk normal. ── */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1.1fr] gap-6 md:items-stretch">
        {/* ── PANEL KIRI: Status Streak, Perfect Streak, Level & Akurasi ── */}
        <div className="flex h-full flex-col gap-5">
          <h1 className="sr-only">Streak</h1>

          {/* Hero — angka streak raksasa + Lexi di samping api. Tanpa kartu:
              angkanya sendiri yang jadi pusat halaman. */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex min-w-0 flex-col">
              <span className="font-display text-[6.5rem] font-extrabold leading-[0.85] tracking-tight tabular-nums text-streak-display sm:text-[7.5rem]">
                {user.streak}
              </span>
              <span className="mt-2 font-display text-xl font-extrabold text-streak-display">
                hari streak
              </span>
              <p className="mt-2 max-w-[18ch] text-sm font-semibold leading-snug text-zinc-400">
                {isInDanger
                  ? 'Belajar hari ini untuk jaga streak-mu!'
                  : activeToday
                    ? 'Streak kamu aman hari ini. Mantap!'
                    : 'Mulai belajar untuk menyalakan streak!'}
              </p>
            </div>
            <Mascot pose={mascotPose} size={144} className="shrink-0" />
          </div>

          <p className="flex items-center gap-2 rounded-2xl bg-streak/10 px-4 py-3 text-sm font-semibold text-zinc-200">
            <Flame size={18} aria-hidden="true" className="shrink-0 fill-streak text-streak" />
            Selesaikan minimal satu lesson setiap hari agar streak-mu terus menyala.
          </p>

          {/* Ringkasan — tiga angka datar, bukan tiga kartu bersarang. */}
          <ul className="grid grid-cols-3 divide-x divide-zinc-700 rounded-2xl border border-zinc-700">
            {[
              { label: 'Rekor terbaik', value: `${user.longestStreak} hari` },
              { label: 'Tingkat aktif', value: currentLevel },
              { label: 'Akurasi', value: accuracyPercent },
            ].map((it) => (
              <li key={it.label} className="flex flex-col items-center gap-0.5 px-2 py-3 text-center">
                <span className="text-lg font-black tabular-nums text-zinc-100">{it.value}</span>
                <span className="text-xs font-semibold text-zinc-400">{it.label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ── PANEL KANAN: Kalender Streak ── */}
        <div className="h-full rounded-3xl border border-zinc-700 bg-zinc-800/70 p-5 shadow-sm">
          <StreakCalendar completedDates={completedDates} streakFreezes={user.streakFreezes} />
        </div>
      </div>

      {/* ── Streak Teratas — kompetisi kecil antar pembelajar ── */}
      <section
        aria-label="Streak teratas"
        className="rounded-3xl border border-zinc-700 bg-zinc-800/70 p-5 shadow-sm"
      >
        <h2 className="mb-4 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-zinc-500">
          <Flame size={14} className="text-streak" aria-hidden />
          Streak Teratas
        </h2>

        {topStreaks.length === 0 ? (
          <p className="rounded-2xl border border-zinc-700/60 bg-zinc-900/40 px-4 py-6 text-center text-xs text-zinc-500">
            Belum ada yang punya streak berjalan. Jadilah yang pertama — mulai
            belajar hari ini!
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {topStreaks.map((u, i) => {
              const isMe = u.id === currentUserId
              const displayName = u.name ?? 'Pelajar Lexora'
              return (
                <li
                  key={u.id}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 ${
                    isMe
                      ? 'border-brand-500/60 bg-brand-100/60'
                      : 'border-zinc-700/60 bg-zinc-900/40'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                      i === 0
                        ? 'bg-streak/15 text-streak'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-sm font-bold ${isMe ? 'text-brand-700' : 'text-zinc-200'}`}>
                    {displayName}
                    {isMe && (
                      <span className="ml-1.5 text-xs font-black uppercase text-brand-text">
                        (kamu)
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-sm font-black tabular-nums text-streak">
                    <Flame size={14} aria-hidden className="fill-streak/30" />
                    {u.streak}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
