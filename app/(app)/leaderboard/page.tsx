import { Crown, Medal, Trophy, ArrowUp, ArrowDown, Timer, Zap, Lock } from 'lucide-react'
import { Fragment } from 'react'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import Link from 'next/link'
import Avatar from '@/components/Avatar'
import { levelForXp } from '@/lib/level'
import { prisma } from '@/lib/prisma'
import { getSessionUser } from '@/lib/session'
import EmptyState from '@/components/EmptyState'
import LeagueBadge from '@/components/LeagueBadge'
import { checkAndResetWeeklyLeagueGlobal, getWeekStart } from '@/lib/league'
import { parseDivision, Division } from '@/lib/division'

const TOP_LIMIT = 20

// ── Division config — konsisten dengan tema sage LEXORA ────────────
// Warna hanya dari token tema (warning = perunggu, zinc = perak, xp = emas),
// bukan palet Tailwind mentah, supaya ikut berganti di mode gelap.
const DIVISION_META = {
  BRONZE: {
    name: 'Perunggu',
    badge: 'bg-warning/10 text-warning border border-warning/30',
    tagline: 'Tempatkan dirimu di Top 3 untuk promosi ke Divisi Perak!',
    icon: <Trophy size={14} className="text-warning" aria-hidden />,
  },
  SILVER: {
    name: 'Perak',
    badge: 'bg-zinc-700/40 text-zinc-100 border border-zinc-600/60',
    tagline: 'Top 3 naik ke Emas! Bottom 3 atau tidak aktif turun ke Perunggu.',
    icon: <Medal size={14} className="text-zinc-400" aria-hidden />,
  },
  GOLD: {
    name: 'Emas',
    badge: 'bg-xp-100 text-xp-800 border border-xp-400/50',
    tagline: 'Liga tertinggi! Pertahankan Top 3 untuk meraih lencana Juara!',
    icon: <Crown size={14} className="text-xp-600" aria-hidden />,
  },
} as const

const DIVISION_ORDER: Division[] = ['BRONZE', 'SILVER', 'GOLD']

// Division type diekspor dari @/lib/division untuk konsistensi validasi.

// ── Rank number ──────────────────────────────────────────────────
// Medali hanya di podium (yang sudah mengumpulkan XP); di daftar cukup angka,
// supaya peringkat 3 dengan 0 XP tidak tampak seperti juara.
function RankBadge({ rank }: { rank: number }) {
  return (
    <span className="flex h-7 w-7 items-center justify-center text-sm font-black text-zinc-400 tabular-nums">
      {rank}
    </span>
  )
}

// ── Podium card for Top 3 ─────────────────────────────────────────
function PodiumCard({
  rank,
  name,
  xpThisWeek,
  isMe,
}: {
  rank: 1 | 2 | 3
  name: string
  xpThisWeek: number
  isMe: boolean
}) {
  // Rank 1 = emas (token xp), Rank 2 = perak (sand terang: zinc-800/700),
  // Rank 3 = perunggu (amber lembut). Warna podium TETAP mengikuti rank,
  // walau itu kartu "kamu" — status juara tidak boleh tertimpa. Penanda
  // "kamu" cukup lewat ring luar + label, bukan ganti warna avatar.
  const configs = {
    1: {
      height: 'h-24',
      borderColor: 'border-xp-400/60',
      bgColor: 'bg-xp-100',
      avatarBg: 'bg-xp-200 border-xp-400 text-xp-700',
      numBg: 'bg-xp-500 text-on-xp',
      order: 'order-2',
      icon: <Crown size={16} className="text-xp-600" aria-hidden />,
    },
    2: {
      height: 'h-16',
      borderColor: 'border-zinc-600/60',
      bgColor: 'bg-zinc-800',
      avatarBg: 'bg-zinc-700 border-zinc-600 text-zinc-100',
      numBg: 'bg-zinc-500 text-zinc-950',
      order: 'order-1',
      icon: null,
    },
    3: {
      height: 'h-12',
      borderColor: 'border-warning/30',
      bgColor: 'bg-warning/10',
      avatarBg: 'bg-warning/10 border-warning/40 text-warning',
      numBg: 'bg-warning text-on-warning',
      order: 'order-3',
      icon: null,
    },
  }
  const c = configs[rank]

  return (
    <div className={`flex flex-col items-center gap-1.5 ${c.order}`}>
      {c.icon}
      <Avatar
        name={name}
        size={rank === 1 ? 56 : 48}
        className={isMe ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-zinc-900' : ''}
      />
      <p className={`max-w-[76px] truncate text-center text-xs font-black leading-tight ${isMe ? 'text-brand-text' : 'text-zinc-400'}`}>
        {name}
        {isMe && <span className="block text-xs font-bold text-brand-text">(kamu)</span>}
      </p>
      <p className="flex items-center gap-0.5 text-xs font-bold tabular-nums text-xp-700">
        <Zap size={12} className="text-xp-500" fill="currentColor" aria-hidden />
        {xpThisWeek.toLocaleString('id-ID')}
      </p>
      {/* Pedestal bar */}
      <div className={`${c.height} w-full rounded-t-xl border border-b-0 ${c.borderColor} ${c.bgColor} flex items-start justify-center pt-2`}>
        <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-black ${c.numBg}`}>
          {rank}
        </span>
      </div>
    </div>
  )
}

// ── List row ──────────────────────────────────────────────────────
function Row({
  rank,
  name,
  xp,
  xpThisWeek,
  isMe,
}: {
  rank: number
  name: string
  xp: number
  xpThisWeek: number
  isMe: boolean
}) {
  // Semua baris netral; zona promosi/degradasi ditandai satu garis pemisah
  // (ZoneDivider) di antara baris, bukan dengan mewarnai tiap baris. Hanya
  // baris "kamu" yang diberi penekanan.
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
        isMe ? 'border-brand-500/60 bg-brand-500/10' : 'border-transparent'
      }`}
    >
      <RankBadge rank={rank} />
      <Avatar name={name} size={40} />

      <span className="min-w-0 flex-1 truncate">
        <span className={`block text-sm font-bold leading-tight ${isMe ? 'text-brand-text' : 'text-zinc-100'}`}>
          {name}
          {isMe && <span className="ml-1.5 text-xs font-black uppercase">(kamu)</span>}
        </span>
        <span className="mt-0.5 block text-xs font-semibold text-zinc-400">Lv {levelForXp(xp)}</span>
      </span>

      <span className="flex shrink-0 items-center gap-1 text-sm font-black tabular-nums text-xp-700">
        <Zap size={14} className="text-xp-500" fill="currentColor" aria-hidden />
        {xpThisWeek.toLocaleString('id-ID')} XP
      </span>
    </li>
  )
}

// Garis pemisah zona di antara baris — satu penanda per zona.
function ZoneDivider({ kind, label }: { kind: 'promo' | 'demote'; label: string }) {
  const Icon = kind === 'promo' ? ArrowUp : ArrowDown
  const color = kind === 'promo' ? 'text-success' : 'text-danger'
  return (
    <li role="separator" aria-label={label} className={`flex items-center gap-3 px-2 py-1 ${color}`}>
      <span className="h-px flex-1 bg-current opacity-30" />
      <span className="flex items-center gap-1.5 text-xs font-extrabold">
        <Icon size={14} aria-hidden />
        {label}
      </span>
      <span className="h-px flex-1 bg-current opacity-30" />
    </li>
  )
}

// ── Page ──────────────────────────────────────────────────────────

export const metadata = { title: 'Liga Mingguan' }

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ division?: string }>
}) {
  const sessionUser = await getSessionUser()
  if (!sessionUser) redirect('/login')

  // Reset liga dijalankan non-blocking setelah respons (tidak menahan render).
  // Trade-off: pada request pertama tiap minggu, papan peringkat bisa tampil
  // dengan data minggu sebelumnya sesaat; refresh berikutnya sudah ter-reset.
  after(async () => {
    await checkAndResetWeeklyLeagueGlobal()
  })

  const sp = await searchParams
  const me = await prisma.user.findUniqueOrThrow({
    where: { id: sessionUser.id },
    select: { id: true, name: true, xp: true, xpThisWeek: true, division: true, createdAt: true },
  })

  // Validasi division via whitelist: jika nilai dari searchParams tidak ada di
  // enum BRONZE/SILVER/GOLD, fallback aman ke divisi user sendiri atau 'BRONZE'.
  const fallbackDivision = parseDivision(me.division, 'BRONZE')
  const selectedDivision = parseDivision(sp.division, fallbackDivision)

  const [topUsers, myRankCount] = await Promise.all([
    prisma.user.findMany({
      where: { division: selectedDivision },
      orderBy: [{ xpThisWeek: 'desc' }, { createdAt: 'asc' }],
      take: TOP_LIMIT,
      select: { id: true, name: true, xp: true, xpThisWeek: true },
    }),
    prisma.user.count({
      where: {
        division: selectedDivision,
        OR: [
          { xpThisWeek: { gt: me.xpThisWeek } },
          { xpThisWeek: me.xpThisWeek, createdAt: { lt: me.createdAt } },
        ],
      },
    }),
  ])

  const inTop = topUsers.some((u) => u.id === me.id)
  const myRank = myRankCount + 1

  const now = new Date()
  const currentWeekStart = getWeekStart(now)
  const nextWeekStart = new Date(currentWeekStart.getTime() + 7 * 24 * 60 * 60 * 1000)
  const diffMs = nextWeekStart.getTime() - now.getTime()
  const diffDays = Math.max(0, Math.floor(diffMs / (24 * 60 * 60 * 1000)))
  const diffHours = Math.max(0, Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)))

  const meta = DIVISION_META[selectedDivision]
  // Podium hanya untuk yang benar-benar mengumpulkan XP minggu ini — di awal
  // minggu semua 0 XP, dan memahkotai "juara 0 XP" terasa hampa. Pedestal
  // kosong menunggu sampai ada yang belajar.
  const topThree = topUsers.slice(0, 3).filter((u) => u.xpThisWeek > 0)
  const restUsers = topUsers.slice(topThree.length)
  const restStart = topThree.length + 1

  // Zona degradasi: di luar Perunggu, baris tanpa XP minggu ini atau 3 terbawah.
  // Karena daftar terurut menurun, zona ini kontigu di ujung — cukup tandai
  // baris pertamanya.
  const isDemotion = (rank: number, xpThisWeek: number) =>
    selectedDivision !== 'BRONZE' &&
    (xpThisWeek === 0 || (rank > 3 && rank > topUsers.length - 3))
  // Minggu baru: belum ada yang punya XP. Podium kosong dan garis degradasi di
  // atas peringkat 1 membuat semua orang tampak "terancam turun" — ganti dengan
  // ajakan memulai, dan tunda garis zona sampai ada yang belajar.
  const weekNotStarted = topThree.length === 0
  const firstDemotionIdx = weekNotStarted
    ? -1
    : restUsers.findIndex((u, i) => isDemotion(i + restStart, u.xpThisWeek))
  const myDivisionIdx = DIVISION_ORDER.indexOf(parseDivision(me.division, 'BRONZE'))
  const nextDivisionName =
    selectedDivision === 'GOLD' ? null : DIVISION_META[DIVISION_ORDER[DIVISION_ORDER.indexOf(selectedDivision) + 1]].name

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">

      {/* ── Tangga divisi ───────────────────────────────────────────
          Tiga lencana berurutan: divisi yang dipilih menyala dan besar,
          divisi di atas divisi-mu yang belum tercapai dikunci (tetap bisa
          dilihat). Menggantikan tab teks + lencana hero yang dobel. */}
      <nav aria-label="Divisi liga" className="grid grid-cols-3 items-end gap-2">
        {DIVISION_ORDER.map((div, i) => {
          const isActive = selectedDivision === div
          const isUserDiv = me.division === div
          const isLocked = i > myDivisionIdx
          const m = DIVISION_META[div]
          return (
            <Link
              key={div}
              href={`/leaderboard?division=${div.toLowerCase()}`}
              aria-current={isActive ? 'page' : undefined}
              aria-label={`Divisi ${m.name}${isUserDiv ? ', divisimu' : ''}${isLocked ? ', belum tercapai' : ''}`}
              className="group flex min-h-11 flex-col items-center gap-1.5 rounded-2xl px-1 pb-2 pt-3 transition-colors hover:bg-zinc-800/50 focus-visible:outline-2 focus-visible:outline-brand-500"
            >
              <span
                className={`relative transition-[transform,filter,opacity] duration-200 ease-out ${
                  isActive ? 'scale-110' : 'opacity-70 group-hover:opacity-100'
                } ${isLocked ? 'grayscale' : ''}`}
              >
                <LeagueBadge division={div} size={isActive ? 64 : 52} priority={isActive} />
                {isLocked && (
                  <Lock
                    size={16}
                    aria-hidden
                    className="absolute -bottom-1 -right-1 rounded-full bg-zinc-800 p-0.5 text-zinc-300"
                  />
                )}
              </span>
              <span className={`text-xs font-black ${isActive ? 'text-zinc-100' : 'text-zinc-400'}`}>
                {m.name}
              </span>
              {isUserDiv && (
                <span className="rounded-full bg-brand-600 px-2 py-px text-xs font-black text-on-brand">
                  Divisimu
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* ── Judul & status liga ─────────────────────────────────── */}
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-xl font-extrabold leading-tight tracking-tight text-zinc-100 md:text-2xl">
          Liga {meta.name}
        </h1>
        <p className="text-sm leading-relaxed text-zinc-400 text-pretty">{meta.tagline}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex w-max items-center gap-1.5 text-xs font-black tabular-nums text-zinc-300">
            <Timer size={14} className="shrink-0 text-brand-500" aria-hidden />
            Berakhir dalam <span className="text-brand-text">{diffDays}h {diffHours}j</span>
          </span>
          {/* Peringkat ditulis di sini hanya kalau baris "kamu" tidak ada di
              daftar; kalau ada, baris yang disorot sudah menjawabnya. */}
          {me.division === selectedDivision && !inTop && (
            <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2.5 py-1 text-xs font-black text-brand-text">
              Peringkatmu #{myRank}
            </span>
          )}
        </div>
      </header>

      {topUsers.length === 0 ? (
        <EmptyState
          title="Papan peringkat masih kosong"
          description="Selesaikan lesson pertama kamu minggu ini untuk menempati posisi teratas!"
          image={{ src: '/assets/treasure-map.png', ratio: 1, width: 128 }}
        />
      ) : (
        <>
          {/* ── Podium Top 3 (atau ajakan memulai di minggu baru) ──── */}
          {weekNotStarted ? (
            <section
              aria-labelledby="week-start-heading"
              className="flex flex-col items-center gap-3 rounded-3xl border border-zinc-800/80 bg-zinc-900/50 px-5 py-6 text-center"
            >
              <Trophy size={32} className="text-xp-500" aria-hidden />
              <h2 id="week-start-heading" className="font-display text-lg font-extrabold text-zinc-100">
                Minggu baru dimulai
              </h2>
              <p className="max-w-xs text-sm leading-relaxed text-zinc-400 text-pretty">
                Belum ada yang mengumpulkan XP di Liga {meta.name} minggu ini. Selesaikan satu
                lesson untuk naik ke podium lebih dulu.
              </p>
              {me.division === selectedDivision && (
                <Link
                  href="/learn"
                  className="mt-1 inline-flex min-h-11 items-center justify-center rounded-xl border-b-4 border-brand-lip bg-brand-600 px-5 py-2.5 text-sm font-black text-on-brand transition hover:bg-brand-700 active:translate-y-0.5 active:border-b-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                >
                  Mulai lesson
                </Link>
              )}
            </section>
          ) : (
            <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/50 px-4 pb-2 pt-4">
              <h2 className="sr-only">Posisi teratas minggu ini</h2>
              <div className="grid grid-cols-3 items-end gap-2">
                {([2, 1, 3] as const).map((podiumRank) => {
                  const user = topThree[podiumRank - 1]
                  if (!user) {
                    return (
                      <div key={podiumRank} className={`flex flex-col items-center gap-2 ${podiumRank === 1 ? 'order-2' : podiumRank === 2 ? 'order-1' : 'order-3'}`}>
                        <div className="h-10 w-10 rounded-2xl border border-zinc-700 bg-zinc-800/50" />
                        <div className={`${podiumRank === 1 ? 'h-24' : podiumRank === 2 ? 'h-16' : 'h-12'} w-full rounded-t-xl border border-b-0 border-zinc-800 bg-zinc-900/30`} />
                      </div>
                    )
                  }
                  return (
                    <PodiumCard
                      key={user.id}
                      rank={podiumRank}
                      name={user.name ?? 'Pelajar'}
                      xpThisWeek={user.xpThisWeek}
                      isMe={user.id === me.id}
                    />
                  )
                })}
              </div>
            </div>
          )}

          {/* ── Daftar peringkat berikutnya — dengan garis zona promosi/degradasi ── */}
          <ol className="flex flex-col gap-1" aria-label="Peringkat">
            {topThree.some((u) => u.xpThisWeek > 0) && (
              <ZoneDivider
                kind="promo"
                label={nextDivisionName ? `Top 3 naik ke Liga ${nextDivisionName}` : 'Top 3 juara Liga Emas'}
              />
            )}
            {restUsers.length === 0 && (
              <li className="px-2 py-3 text-center text-xs text-zinc-400">
                Belum ada peserta lain di divisi ini.
              </li>
            )}
            {restUsers.map((user, index) => (
              <Fragment key={user.id}>
                {index === firstDemotionIdx && (
                  <ZoneDivider kind="demote" label="Zona degradasi" />
                )}
                <Row
                  rank={index + restStart}
                  name={user.name ?? 'Pelajar'}
                  xp={user.xp}
                  xpThisWeek={user.xpThisWeek}
                  isMe={user.id === me.id}
                />
              </Fragment>
            ))}
          </ol>
        </>
      )}

      {/* ── User's out-of-top row ───────────────────────────────── */}
      {!inTop && me.division === selectedDivision && (
        <>
          <p className="text-center text-xs font-bold tracking-widest text-zinc-500" aria-hidden>• • •</p>
          <ol aria-label="Posisiku di luar top 20">
            <Row
              rank={myRank}
              name={me.name ?? 'Pelajar'}
              xp={me.xp}
              xpThisWeek={me.xpThisWeek}
              isMe
            />
          </ol>
        </>
      )}
    </div>
  )
}
