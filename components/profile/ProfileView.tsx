import { Flame, Trophy, Zap, TrendingUp, Calendar, Settings } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import Avatar from '@/components/Avatar'
import LeagueBadge, { type Division } from '@/components/LeagueBadge'
import AchievementBadges from '@/components/profile/AchievementBadges'
import type { AchievementCategory } from '@/lib/achievements'

export type ProfileViewProps = {
  user: {
    email: string
    name: string | null
    createdAt: Date
    xp: number
    streak: number
    longestStreak: number
    division: string
    goldWins: number
    gems: number
  }
  cefr: { code: string; name: string } | null
  achievementCategories: AchievementCategory[]
}

// Tampilan murni profil (tanpa akses data) — dipisah dari page.tsx supaya bisa
// dirender dengan data contoh untuk pengecekan visual.
export default function ProfileView({ user, cefr, achievementCategories }: ProfileViewProps) {
  const joinedAt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(user.createdAt)
  const displayName = user.name ?? user.email

  const divisionLabel =
    user.division === 'GOLD' ? 'Emas' : user.division === 'SILVER' ? 'Perak' : 'Perunggu'
  // Warna dari token tema (bukan palet Tailwind mentah) supaya ikut berubah
  // di mode gelap dan tetap lolos kontras.
  const divisionColor =
    user.division === 'GOLD'
      ? 'text-xp-800 bg-xp-100 border-xp-400/50'
      : user.division === 'SILVER'
      ? 'text-zinc-300 bg-zinc-700/40 border-zinc-600/60'
      : 'text-warning bg-warning/10 border-warning/30'

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">

      {/* ── Identity Card ────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden rounded-3xl border border-zinc-700/60 bg-zinc-800/50 backdrop-blur-sm shadow-xl"
        aria-label="Kartu profil pengguna"
      >
        {/* Cover polos — tanpa gradien/pola; avatar yang jadi fokus. */}
        <div className="relative h-20 bg-brand-600" aria-hidden>

          {/* Tombol Settings di banner — hanya mobile; desktop pakai Settings
              di sidebar (lg+), jadi disembunyikan agar tidak dobel. */}
          <Link
            href="/settings"
            aria-label="Buka pengaturan"
            className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-zinc-900/40 text-white/90 backdrop-blur-sm transition-colors hover:bg-zinc-900/60 hover:text-white lg:hidden"
          >
            <Settings size={18} aria-hidden />
          </Link>
        </div>

        <div className="px-5 pb-5">
          {/* Avatar menimpa banner; lencana CEFR sejajar di kanan, di bawah
              banner. Nama & email di baris sendiri selebar kartu supaya tidak
              terpotong di layar sempit. */}
          <div className="flex items-start justify-between gap-3">
            <div className="-mt-10 shrink-0 overflow-hidden rounded-2xl border-4 border-zinc-900 shadow-xl ring-2 ring-brand-500/30">
              <Avatar name={displayName} size={76} />
            </div>
            {cefr && (
              <div className="mt-3 flex shrink-0 flex-col items-center rounded-2xl border border-brand-500/30 bg-brand-500/10 px-3 py-1.5">
                <span className="text-sm font-black leading-tight text-brand-text">{cefr.code}</span>
                <span className="text-xs font-bold uppercase leading-tight text-brand-text">
                  {cefr.name.split(' ')[0]}
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 min-w-0">
            <h1 className="break-words text-xl font-black leading-tight tracking-tight text-zinc-100">
              {displayName}
            </h1>
            <p className="mt-0.5 break-all text-xs text-zinc-400">{user.email}</p>
          </div>

          {/* Meta info */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-black uppercase tracking-wide ${divisionColor}`}>
              <LeagueBadge division={user.division as Division} size={16} className="shrink-0" />
              Liga {divisionLabel}
            </span>
            {user.goldWins > 0 && (
              <span className="flex items-center gap-1 rounded-full border border-xp-400/50 bg-xp-100 px-2.5 py-1 text-xs font-black uppercase text-xp-800">
                <Trophy size={12} aria-hidden /> {user.goldWins}× Juara Emas
              </span>
            )}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-zinc-500">
            <Calendar size={12} aria-hidden />
            Bergabung {joinedAt}
          </p>
        </div>
      </section>

      {/* ── Ringkasan ───────────────────────────────────────────────
          Datar: ikon + angka + label, tanpa kartu atau tile berwarna. Hanya
          ikonnya yang membawa warna; angkanya netral supaya mata menangkap
          satu hirarki. */}
      <section aria-label="Statistik performa belajar">
        <h2 className="mb-3 text-sm font-extrabold text-zinc-100">Ringkasan</h2>
        <ul className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-2xl border border-zinc-700/60 bg-zinc-800/50 p-5">
          {[
            { label: 'Streak (hari)', value: user.streak, icon: <Flame size={26} className="text-streak" fill="currentColor" aria-hidden /> },
            { label: 'Total XP', value: user.xp, icon: <Zap size={26} className="text-xp-500" fill="currentColor" aria-hidden /> },
            {
              label: 'Gems',
              value: user.gems,
              icon: (
                <span className="relative block h-[26px] w-[26px]">
                  <Image src="/icons-flat/128/gem-emerald.png" alt="" fill sizes="26px" className="object-contain" />
                </span>
              ),
            },
            { label: 'Streak terbaik', value: user.longestStreak, icon: <TrendingUp size={26} className="text-brand-500" aria-hidden /> },
          ].map(({ label, value, icon }) => (
            <li key={label} className="flex items-center gap-3">
              <span className="flex w-8 shrink-0 justify-center">{icon}</span>
              <div className="min-w-0">
                <p className="text-2xl font-black tabular-nums leading-none text-zinc-100">
                  {value.toLocaleString('id-ID')}
                </p>
                <p className="mt-1 text-xs font-semibold text-zinc-400">{label}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Pencapaian (signature) ──────────────────────────────── */}
      <AchievementBadges categories={achievementCategories} />
    </div>
  )
}
