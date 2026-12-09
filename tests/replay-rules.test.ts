import { describe, expect, it } from 'vitest'
import {
  GAME_DURATION,
  isFullXpRun,
  MIN_COMPLETED_PLAY_MS,
  minPlayMs,
} from '@/app/(app)/game/scoring'

describe('isFullXpRun', () => {
  it('percobaan pertama selalu XP penuh, selesai atau tidak', () => {
    expect(isFullXpRun(null, false)).toBe(true)
    expect(isFullXpRun(null, true)).toBe(true)
  })

  it('menyelesaikan lesson untuk pertama kali tetap XP penuh', () => {
    expect(isFullXpRun({ completed: false }, true)).toBe(true)
  })

  it('gagal lagi di lesson yang sudah pernah dicoba kena faktor replay', () => {
    // Menutup farming "berhenti satu cocokan sebelum selesai".
    expect(isFullXpRun({ completed: false }, false)).toBe(false)
  })

  it('mengulang lesson yang sudah selesai kena faktor replay', () => {
    expect(isFullXpRun({ completed: true }, true)).toBe(false)
    expect(isFullXpRun({ completed: true }, false)).toBe(false)
  })
})

describe('minPlayMs', () => {
  it('run selesai cukup durasi minimal singkat', () => {
    expect(minPlayMs(true)).toBe(MIN_COMPLETED_PLAY_MS)
  })

  it('run tidak selesai harus hampir sepanjang timer game', () => {
    expect(minPlayMs(false)).toBeGreaterThanOrEqual(GAME_DURATION * 1000 - 5_000)
    expect(minPlayMs(false)).toBeLessThanOrEqual(GAME_DURATION * 1000)
  })
})
