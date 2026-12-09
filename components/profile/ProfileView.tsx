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
  const joinedAt = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(user.createdAt)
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

      {/* ── Identitas ─────────────────────────────────────────────
          Avatar besar di tengah seperti profil Duolingo; email tidak dipajang
          (data pribadi, ada di Pengaturan). Satu baris meta: tingkat, liga,
          tahun bergabung. */}
      <section className="relative flex flex-col items-center gap-3 pt-2 text-center" aria-label="Profil">
        <Link
          href="/settings"
          aria-label="Buka pengaturan"
          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 lg:hidden"
        >
          <Settings size={22} aria-hidden />
        </Link>
        <Avatar name={displayName} size={112} />
        <div className="min-w-0">
          <h1 className="break-words font-display text-2xl font-extrabold leading-tight text-zinc-100">
            {displayName}
          </h1>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-zinc-400">
            <Calendar size={14} aria-hidden />
            Bergabung {joinedAt}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {cefr && (
            <span className="rounded-full bg-brand-600 px-3 py-1 text-xs font-black text-on-brand">
              {cefr.code} · {cefr.name.split(' ')[0]}
            </span>
          )}
          <span className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black ${divisionColor}`}>
            <LeagueBadge division={user.division as Division} size={16} className="shrink-0" />
            Liga {divisionLabel}
          </span>
          {user.goldWins > 0 && (
            <span className="flex items-center gap-1 rounded-full border border-xp-400/50 bg-xp-100 px-3 py-1 text-xs font-black text-xp-800">
              <Trophy size={12} aria-hidden /> {user.goldWins}× Juara Emas
            </span>
          )}
        </div>
      </section>

      {/* ── Ringkasan ───────────────────────────────────────────────
          Datar: ikon + angka + label, tanpa kartu atau tile berwarna. Hanya
          ikonnya yang membawa warna; angkanya netral supaya mata menangkap
          satu hirarki. */}
      <section aria-label="Statistik performa belajar">
        <h2 className="mb-3 font-display text-lg font-extrabold text-zinc-100">Ringkasan</h2>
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
