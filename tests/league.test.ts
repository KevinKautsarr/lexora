import { beforeEach, describe, expect, it, vi } from 'vitest'

type U = {
  id: string
  division: string
  xpThisWeek: number
  goldWins: number
  lastWeekStart: Date
  previousDivision: string | null
}

// Database tiruan di memori: LeagueWeek punya PK unik, transaksi interaktif
// bekerja pada salinan lalu di-commit (dan klaim PK yang sedang berjalan
// diperlakukan sebagai bentrok, seperti Postgres yang menunggu lalu P2002).
const db = vi.hoisted(() => ({
  users: [] as unknown[],
  weeks: new Set<number>(),
  claimed: new Set<number>(),
}))

vi.mock('@/lib/prisma', () => {
  const asUsers = () => db.users as U[]
  const tx = {
    leagueWeek: {
      create: async ({ data }: { data: { weekStart: Date } }) => {
        const k = data.weekStart.getTime()
        if (db.weeks.has(k) || db.claimed.has(k)) throw Object.assign(new Error('unique'), { code: 'P2002' })
        db.claimed.add(k)
      },
    },
    user: {
      findMany: async () => {
        await Promise.resolve()
        return asUsers().map((u) => ({ id: u.id, division: u.division, xpThisWeek: u.xpThisWeek }))
      },
      updateMany: async ({ where, data }: { where: { id: { in: string[] } }; data: Record<string, unknown> }) => {
        for (const u of asUsers()) {
          if (!where.id.in.includes(u.id)) continue
          const { goldWins, ...rest } = data as { goldWins?: { increment: number } }
          Object.assign(u, rest)
          if (goldWins) u.goldWins += goldWins.increment
        }
      },
    },
  }
  return {
    prisma: {
      leagueWeek: {
        findUnique: async ({ where }: { where: { weekStart: Date } }) =>
          db.weeks.has(where.weekStart.getTime()) ? { weekStart: where.weekStart } : null,
      },
      $transaction: async (cb: (t: typeof tx) => Promise<void>) => {
        const before = new Set(db.claimed)
        try {
          await cb(tx)
          for (const k of db.claimed) db.weeks.add(k)
        } catch (e) {
          db.claimed.clear()
          before.forEach((k) => db.claimed.add(k))
          throw e
        }
      },
    },
  }
})

import { checkAndResetWeeklyLeagueGlobal, computeLeagueBuckets, getWeekStart } from '@/lib/league'

const lastWeek = new Date('2026-11-30T10:00:00Z')
const mk = (id: string, division: string, xp: number): U => ({
  id,
  division,
  xpThisWeek: xp,
  goldWins: 0,
  lastWeekStart: lastWeek,
  previousDivision: null,
})
const byId = (id: string) => (db.users as U[]).find((u) => u.id === id)!

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-07T00:05:00Z')) // Senin
  db.weeks.clear()
  db.claimed.clear()
  db.users = [mk('g1', 'GOLD', 900), mk('g2', 'GOLD', 500), mk('g3', 'GOLD', 400), mk('g4', 'GOLD', 10), mk('b1', 'BRONZE', 50)]
})

describe('reset liga mingguan', () => {
  it('berjalan sekali: pemenang emas +1 dan XP mingguan di-reset', async () => {
    await checkAndResetWeeklyLeagueGlobal()
    expect(byId('g1').goldWins).toBe(1)
    expect(byId('g1').xpThisWeek).toBe(0)
    expect(byId('g1').division).toBe('GOLD')
  })

  it('pemanggilan berurutan kedua tidak mengubah apa pun', async () => {
    await checkAndResetWeeklyLeagueGlobal()
    await checkAndResetWeeklyLeagueGlobal()
    expect(byId('g1').goldWins).toBe(1)
    expect(byId('g1').division).toBe('GOLD')
  })

  it('pemanggilan bersamaan tidak menggandakan goldWins', async () => {
    await Promise.all([checkAndResetWeeklyLeagueGlobal(), checkAndResetWeeklyLeagueGlobal(), checkAndResetWeeklyLeagueGlobal()])
    expect(byId('g1').goldWins).toBe(1)
    expect(byId('g2').goldWins).toBe(1)
    expect(byId('g3').goldWins).toBe(1)
  })

  it('pendaftaran baru setelah Senin 00:00 tidak membatalkan reset', async () => {
    ;(db.users as U[]).push({ ...mk('new', 'BRONZE', 0), lastWeekStart: new Date('2026-12-07T00:00:01Z') })
    await checkAndResetWeeklyLeagueGlobal()
    expect(byId('g1').goldWins).toBe(1)
    expect(byId('g1').xpThisWeek).toBe(0)
  })

  it('minggu berikutnya reset lagi', async () => {
    await checkAndResetWeeklyLeagueGlobal()
    vi.setSystemTime(new Date('2026-12-14T00:05:00Z'))
    byId('g1').xpThisWeek = 100
    await checkAndResetWeeklyLeagueGlobal()
    expect(byId('g1').goldWins).toBe(2)
  })

  it('transaksi yang gagal tidak meninggalkan penanda (bisa dicoba lagi)', async () => {
    const original = db.users
    db.users = null as unknown as unknown[] // findMany akan melempar
    await expect(checkAndResetWeeklyLeagueGlobal()).rejects.toThrow()
    expect(db.weeks.size).toBe(0)
    db.users = original
    await checkAndResetWeeklyLeagueGlobal()
    expect(byId('g1').goldWins).toBe(1)
  })
})

describe('computeLeagueBuckets', () => {
  it('top 3 bronze dengan XP > 0 naik ke silver; 0 XP tidak naik', () => {
    const buckets = computeLeagueBuckets([
      { id: 'a', division: 'BRONZE', xpThisWeek: 30 },
      { id: 'b', division: 'BRONZE', xpThisWeek: 20 },
      { id: 'c', division: 'BRONZE', xpThisWeek: 10 },
      { id: 'd', division: 'BRONZE', xpThisWeek: 5 },
      { id: 'z', division: 'BRONZE', xpThisWeek: 0 },
    ])
    const up = buckets.find((b) => b.newDiv === 'SILVER')!
    expect(up.ids.sort()).toEqual(['a', 'b', 'c'])
  })

  it('getWeekStart jatuh pada Senin 00:00 UTC', () => {
    expect(getWeekStart(new Date('2026-12-13T23:59:00Z')).toISOString()).toBe('2026-12-07T00:00:00.000Z')
  })
})
