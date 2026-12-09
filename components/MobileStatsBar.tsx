import Image from 'next/image'
import Link from 'next/link'
import { Flame, Zap } from 'lucide-react'
import { prisma } from '@/lib/prisma'
import { getSessionUser } from '@/lib/session'
import { effectiveStreak, isGoalMetToday } from '@/lib/streak'
import Avatar from '@/components/Avatar'

// Bar statistik ringkas di header mobile (< lg). Sidebar kanan Journey yang
// memuat streak/XP/gems disembunyikan di layar kecil, jadi tanpa bar ini
// pengguna mobile tidak pernah melihat angka kebiasaannya. Tiap chip adalah
// tautan ke halaman terkait dan setinggi 44px agar mudah disentuh.

const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 })

export default async function MobileStatsBar() {
  const sessionUser = await getSessionUser()
  if (!sessionUser) return null

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      name: true,
      email: true,
      streak: true,
      streakFreezes: true,
      xp: true,
      gems: true,
      lastActivityDate: true,
    },
  })
  if (!user) return null

  // Api menyala setelah belajar hari ini; redup = streak belum "dibayar" hari ini.
  const now = new Date()
  const activeToday = isGoalMetToday(user.lastActivityDate, now)
  const streak = effectiveStreak(user.streak, user.lastActivityDate, user.streakFreezes, now)
  const streakLabel =
    streak === 0
      ? 'Streak 0 hari — belajar untuk memulai'
      : activeToday
        ? `Streak ${streak} hari, aman hari ini`
        : `Streak ${streak} hari, belajar hari ini untuk menjaganya`

  const chip =
    'flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-black tabular-nums transition-colors hover:bg-zinc-800/60 focus-visible:outline-2 focus-visible:outline-brand-500'

  return (
    <>
    {/* Avatar → profil, di kiri seperti Duolingo. Logo sudah ada di ikon
        aplikasi/tab; di header mobile, ruang lebih berguna untuk identitas. */}
    <Link
      href="/profile"
      aria-label="Buka profil"
      className="flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-brand-500"
    >
      <Avatar name={user.name ?? user.email} size={36} />
    </Link>
    <nav aria-label="Statistik belajar" className="ml-auto flex items-center">
      <Link href="/streak" aria-label={streakLabel} className={`${chip} ${activeToday ? 'text-streak' : 'text-zinc-500'}`}>
        <Flame size={20} aria-hidden fill={activeToday ? 'currentColor' : 'none'} />
        {streak}
      </Link>
      <Link href="/leaderboard" aria-label={`XP total ${user.xp} — buka liga`} className={`${chip} text-xp-700`}>
        <Zap size={20} aria-hidden className="text-xp-500" fill="currentColor" />
        {compact.format(user.xp)}
      </Link>
      <Link href="/shop" aria-label={`${user.gems} gems — buka toko`} className={`${chip} text-success`}>
        <span className="relative h-5 w-5 shrink-0">
          <Image src="/icons-flat/128/gem-emerald.png" alt="" fill sizes="20px" className="object-contain" />
        </span>
        {compact.format(user.gems)}
      </Link>
    </nav>
    </>
  )
}
