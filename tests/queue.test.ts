import { describe, expect, it } from 'vitest'
import {
  arrangeRightColumn,
  buildQueue,
  effectiveSlotCount,
  initialSlots,
  pickReplacement,
  replaceMatched,
  type SlotState,
  MAX_VISIBLE_SLOTS,
  type CardInstance,
} from '@/app/(app)/game/queue'
import type { WordPair } from '@/app/(app)/game/MatchMadness'

const identity = <T,>(items: T[]): T[] => items

function makePairs(n: number): WordPair[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `w${i}`,
    english: `en${i}`,
    indonesian: `id${i}`,
  }))
}

describe('buildQueue', () => {
  it('menghasilkan setiap pair sebanyak `repeats` kali', () => {
    const pairs = makePairs(3)
    const queue = buildQueue(pairs, 2, identity)
    expect(queue).toHaveLength(6)
    const counts = new Map<string, number>()
    for (const card of queue) counts.set(card.wordId, (counts.get(card.wordId) ?? 0) + 1)
    expect([...counts.values()]).toEqual([2, 2, 2])
  })

  it('instanceId unik per repetisi', () => {
    const queue = buildQueue(makePairs(2), 2, identity)
    const ids = new Set(queue.map((c) => c.instanceId))
    expect(ids.size).toBe(4)
  })
})

describe('effectiveSlotCount', () => {
  it('dibatasi MAX_VISIBLE_SLOTS ketika kata unik banyak', () => {
    expect(effectiveSlotCount(8)).toBe(MAX_VISIBLE_SLOTS)
  })

  it('mengikuti jumlah kata unik ketika lebih sedikit dari MAX_VISIBLE_SLOTS', () => {
    expect(effectiveSlotCount(4)).toBe(4)
    expect(effectiveSlotCount(0)).toBe(0)
  })
})

describe('initialSlots', () => {
  it('slot aktif tidak pernah berisi dua instance dengan wordId sama (8 kata unik)', () => {
    const pairs = makePairs(8)
    const queue = buildQueue(pairs, 2, identity)
    const { active, waiting } = initialSlots(queue, pairs.length)
    expect(active).toHaveLength(MAX_VISIBLE_SLOTS)
    const wordIds = active.map((c) => c!.wordId)
    expect(new Set(wordIds).size).toBe(wordIds.length) // semua unik
    expect(active.length + waiting.length).toBe(16)
  })

  it('lesson dengan kata unik < MAX_VISIBLE_SLOTS: slot dibatasi, tetap tanpa duplikat', () => {
    // 4 kata unik x2 repeats = 8 instance, tapi hanya 4 kata unik →
    // slot aktif HARUS dibatasi ke 4, bukan 5 (mustahil 5 slot tanpa duplikat
    // dari hanya 4 wordId — pigeonhole).
    const pairs = makePairs(4)
    const queue = buildQueue(pairs, 2, identity)
    const { active, waiting } = initialSlots(queue, pairs.length)
    expect(active).toHaveLength(4)
    const wordIds = active.map((c) => c!.wordId)
    expect(new Set(wordIds).size).toBe(4)
    expect(waiting).toHaveLength(4)
  })
})

describe('pickReplacement', () => {
  const card = (wordId: string, rep: number): CardInstance => ({
    instanceId: `${wordId}-${rep}`,
    wordId,
    indonesian: wordId,
    english: wordId,
  })

  it('memilih kandidat yang wordId-nya tidak sedang aktif', () => {
    const active = [card('a', 0), card('b', 0), null]
    const waiting = [card('a', 1), card('c', 0)]
    const idx = pickReplacement(active, waiting)
    expect(waiting[idx].wordId).toBe('c')
  })

  it('mengembalikan -1 kalau antrian kosong', () => {
    expect(pickReplacement([card('a', 0)], [])).toBe(-1)
  })

  it('mengembalikan -1 kalau semua kandidat bentrok (slot ditahan, bukan kartu kembar)', () => {
    const active = [card('a', 0)]
    const waiting = [card('a', 1)]
    expect(pickReplacement(active, waiting)).toBe(-1)
  })

  it('menunda salinan kata yang baru cocok selama ada kandidat lain', () => {
    const active = [card('b', 0), null]
    const waiting = [card('a', 1), card('c', 0)]
    const idx = pickReplacement(active, waiting, 'a')
    expect(waiting[idx].wordId).toBe('c')
  })

  it('tetap memakai salinan kata yang baru cocok kalau hanya itu yang tersisa', () => {
    const active = [card('b', 0), null]
    const waiting = [card('a', 1)]
    expect(pickReplacement(active, waiting, 'a')).toBe(0)
  })
})

describe('replaceMatched — simulasi ronde penuh', () => {
  const shuffle = <T,>(items: T[]): T[] => {
    const r = [...items]
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[r[i], r[j]] = [r[j], r[i]]
    }
    return r
  }

  for (const wordCount of [3, 5, 8, 12]) {
    it(`${wordCount} kata: semua dimainkan, tak ada kartu kembar, pasangan tak langsung kembali`, () => {
      for (let run = 0; run < 300; run++) {
        const pairs = makePairs(wordCount)
        const init = initialSlots(buildQueue(pairs, 2, shuffle), pairs.length)
        let state: SlotState = { ...init, rightOrder: arrangeRightColumn(init.active, shuffle) }
        let played = 0

        for (;;) {
          const visible = state.active.filter((c): c is CardInstance => c !== null)
          if (visible.length === 0) break
          // Invarian papan: tiap kata paling banyak satu kali, kiri & kanan
          // berisi kartu yang sama, dan tak ada pasangan sebaris.
          expect(new Set(visible.map((c) => c.wordId)).size).toBe(visible.length)
          expect(new Set(state.rightOrder.filter(Boolean))).toEqual(new Set(visible))

          const target = visible[Math.floor(Math.random() * visible.length)]
          const others = visible.filter((c) => c !== target)
          const hadAlternative = state.waiting.some(
            (c) => c.wordId !== target.wordId && !others.some((o) => o.wordId === c.wordId),
          )
          const li = state.active.indexOf(target)
          state = replaceMatched(state, target.instanceId, target.instanceId)
          played++
          const newcomer = state.active[li]
          if (newcomer && hadAlternative) expect(newcomer.wordId).not.toBe(target.wordId)
        }

        expect(played).toBe(wordCount * 2)
        expect(state.waiting).toHaveLength(0)
      }
    })
  }

  it('pasangan baru tidak sebaris saat baris kiri & kanan yang kosong berbeda', () => {
    for (let run = 0; run < 300; run++) {
      const pairs = makePairs(8)
      const init = initialSlots(buildQueue(pairs, 2, shuffle), pairs.length)
      let state: SlotState = { ...init, rightOrder: arrangeRightColumn(init.active, shuffle) }
      for (let step = 0; step < 6; step++) {
        const visible = state.active.filter((c): c is CardInstance => c !== null)
        const target = visible[Math.floor(Math.random() * visible.length)]
        state = replaceMatched(state, target.instanceId, target.instanceId)
        state.active.forEach((c, i) => {
          if (c) expect(state.rightOrder[i]).not.toBe(c)
        })
      }
    }
  })
})

describe('arrangeRightColumn', () => {
  const left = ['a', 'b', 'c', 'd', 'e']
  const noRowAligned = (right: string[]) => right.every((r, i) => r !== left[i])

  it('tanpa shuffle: tak ada pasangan sebaris (render server)', () => {
    const right = arrangeRightColumn(left)
    expect(noRowAligned(right)).toBe(true)
    expect([...right].sort()).toEqual(left)
  })

  it('dengan shuffle acak: tak pernah ada pasangan sebaris', () => {
    const shuffle = <T,>(items: T[]): T[] => {
      const r = [...items]
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[r[i], r[j]] = [r[j], r[i]]
      }
      return r
    }
    for (let run = 0; run < 500; run++) {
      const right = arrangeRightColumn(left, shuffle)
      expect(noRowAligned(right)).toBe(true)
      expect([...right].sort()).toEqual(left)
    }
  })

  it('shuffle yang selalu identitas jatuh ke versi geser', () => {
    expect(noRowAligned(arrangeRightColumn(left, identity))).toBe(true)
  })

  it('satu kartu: dikembalikan apa adanya', () => {
    expect(arrangeRightColumn(['a'])).toEqual(['a'])
  })
})
