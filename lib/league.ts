import { prisma } from './prisma'

/**
 * Calculates the start of the week (Monday 00:00:00 UTC) for a given date.
 */
export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date)
  const day = d.getUTCDay()
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1) // Adjust if Sunday
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), diff, 0, 0, 0, 0))
  return monday
}

export type LeagueUser = { id: string; division: string; xpThisWeek: number }
export type LeagueBucket = { division: string; newDiv: string; wonGold: boolean; ids: string[] }

/**
 * Menentukan transisi divisi untuk seluruh user (murni, tanpa I/O supaya bisa
 * diuji). Hasilnya dikelompokkan per transisi agar bisa ditulis dengan satu
 * updateMany per kelompok.
 */
export function computeLeagueBuckets(users: LeagueUser[]): LeagueBucket[] {
  // Group and sort users by division and weekly XP (descending)
  const bronzeUsers = users
    .filter((u) => u.division === 'BRONZE')
    .sort((a, b) => b.xpThisWeek - a.xpThisWeek)

  const silverUsers = users
    .filter((u) => u.division === 'SILVER')
    .sort((a, b) => b.xpThisWeek - a.xpThisWeek)

  const goldUsers = users
    .filter((u) => u.division === 'GOLD')
    .sort((a, b) => b.xpThisWeek - a.xpThisWeek)

  // Kelompokkan user per transisi (divisi-lama → divisi-baru, menang emas
  // atau tidak) lalu eksekusi dengan updateMany per kelompok — maksimal ~7
  // query berapa pun jumlah user, bukan 1 query update per user.
  const buckets = new Map<string, LeagueBucket>()

  for (const u of users) {
    let newDiv = u.division
    let wonGold = false

    if (u.division === 'BRONZE') {
      const rank = bronzeUsers.findIndex((x) => x.id === u.id)
      // Top 3 with positive XP get promoted
      if (rank !== -1 && rank < 3 && u.xpThisWeek > 0) {
        newDiv = 'SILVER'
      }
    } else if (u.division === 'SILVER') {
      const rank = silverUsers.findIndex((x) => x.id === u.id)
      if (u.xpThisWeek === 0) {
        // Users with 0 XP get demoted
        newDiv = 'BRONZE'
      } else if (rank !== -1) {
        if (rank < 3) {
          // Top 3 get promoted
          newDiv = 'GOLD'
        } else {
          // Bottom 3 active users get demoted
          const activeSilver = silverUsers.filter((x) => x.xpThisWeek > 0)
          const activeRank = activeSilver.findIndex((x) => x.id === u.id)
          if (activeRank !== -1 && activeRank >= activeSilver.length - 3) {
            newDiv = 'BRONZE'
          }
        }
      }
    } else if (u.division === 'GOLD') {
      const rank = goldUsers.findIndex((x) => x.id === u.id)
      if (u.xpThisWeek === 0) {
        // 0 XP users demoted
        newDiv = 'SILVER'
      } else if (rank !== -1) {
        if (rank < 3) {
          // Top 3 win and stay in Gold
          newDiv = 'GOLD'
          wonGold = true
        } else {
          // Bottom 3 active users get demoted
          const activeGold = goldUsers.filter((x) => x.xpThisWeek > 0)
          const activeRank = activeGold.findIndex((x) => x.id === u.id)
          if (activeRank !== -1 && activeRank >= activeGold.length - 3) {
            newDiv = 'SILVER'
          }
        }
      }
    }

    const key = `${u.division}|${newDiv}|${wonGold}`
    const bucket = buckets.get(key)
    if (bucket) bucket.ids.push(u.id)
    else buckets.set(key, { division: u.division, newDiv, wonGold, ids: [u.id] })
  }

  return Array.from(buckets.values())
}

/**
 * Global Lazy Reset for the weekly division leaderboard.
 * Berjalan tepat sekali per minggu kalender, pada request aktif pertama.
 *
 * Penanda "minggu ini sudah di-reset" adalah baris LeagueWeek(weekStart) yang
 * di-INSERT di dalam transaksi yang sama dengan reset-nya. PK unik membuat klaim
 * atomik: reset yang bersamaan menunggu commit pertama lalu gagal P2002 dan
 * berhenti, jadi goldWins/divisi tidak pernah diterapkan dua kali. Penanda
 * tidak lagi diturunkan dari User.lastWeekStart, sehingga pendaftaran baru
 * (yang mendapat default now()) tidak bisa membatalkan reset.
 */
export async function checkAndResetWeeklyLeagueGlobal() {
  const currentWeekStart = getWeekStart(new Date())

  // Fast path tanpa transaksi: minggu ini sudah di-reset.
  const done = await prisma.leagueWeek.findUnique({ where: { weekStart: currentWeekStart } })
  if (done) return

  try {
    await prisma.$transaction(
      async (tx) => {
        // Klaim minggu ini; bentrok = request lain sudah/sedang mereset.
        await tx.leagueWeek.create({ data: { weekStart: currentWeekStart } })

        // CATATAN SKALA: select minimal, tapi seluruh user dimuat ke memori —
        // aman sampai puluhan ribu user. Di atas itu, pindahkan ranking ke SQL
        // (ROW_NUMBER() OVER (PARTITION BY division ORDER BY xpThisWeek DESC)).
        const users = await tx.user.findMany({
          select: { id: true, division: true, xpThisWeek: true },
        })
        if (users.length === 0) return

        for (const b of computeLeagueBuckets(users)) {
          await tx.user.updateMany({
            where: { id: { in: b.ids } },
            data: {
              previousDivision: b.division, // Retain for notification popup
              division: b.newDiv,
              xpThisWeek: 0,
              lastWeekStart: currentWeekStart,
              ...(b.wonGold ? { goldWins: { increment: 1 } } : {}),
            },
          })
        }
      },
      { timeout: 20_000, maxWait: 5_000 },
    )
  } catch (e) {
    // P2002 = request lain memenangkan klaim minggu ini; tidak ada yang perlu dilakukan.
    if ((e as { code?: string } | null)?.code === 'P2002') return
    throw e
  }
}
