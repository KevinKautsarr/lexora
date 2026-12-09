export const GAME_DURATION = 60

// Setiap kata muncul 2x dalam satu sesi (repetisi utk latihan ingatan).
export const REPEATS_PER_WORD = 2

// Skor maksimal SATU lesson (bukan per kartu) — dibagi 90% dari jumlah
// pencocokan benar + 10% bonus akurasi, supaya distribusinya sama seperti
// formula lama tapi totalnya diskalakan ke nilai yang lebih wajar.
export const MAX_LESSON_SCORE = 50
const MATCH_SHARE = 0.9
const MAX_ACCURACY_BONUS = MAX_LESSON_SCORE * (1 - MATCH_SHARE) // 5

/**
 * Satu-satunya rumus skor — dipakai klien untuk tampilan dan server sebagai
 * nilai otoritatif saat menyimpan.
 *
 * @param correctCount jumlah pencocokan benar (bisa >wordCount karena tiap
 *   kata muncul REPEATS_PER_WORD kali)
 * @param attempts total percobaan (benar + salah)
 * @param totalMatches total pencocokan yang harus diselesaikan untuk lesson
 *   ini = wordCount * REPEATS_PER_WORD
 * @param completed apakah semua totalMatches sudah tercocok
 */
export function computeScore(
  correctCount: number,
  attempts: number,
  totalMatches: number,
  completed: boolean,
) {
  const accuracy = attempts > 0 ? correctCount / attempts : 0
  const pointsPerMatch = totalMatches > 0 ? (MAX_LESSON_SCORE * MATCH_SHARE) / totalMatches : 0
  const matchPoints = Math.round(correctCount * pointsPerMatch)
  const bonus = completed ? Math.round(accuracy * MAX_ACCURACY_BONUS) : 0
  return { score: matchPoints + bonus, accuracy, bonus, matchPoints }
}

// Faktor XP untuk lesson yang sudah pernah dimainkan.
export const REPLAY_XP_FACTOR = 0.25

/**
 * Apakah run ini dapat XP penuh? Hanya dua kasus:
 * - percobaan pertama di lesson ini (belum ada progress), atau
 * - run yang MENYELESAIKAN lesson untuk pertama kali.
 * Selain itu (ulang lesson yang sudah selesai, atau gagal lagi di lesson yang
 * sudah pernah dicoba) dapat REPLAY_XP_FACTOR. Tanpa aturan kedua, berhenti
 * sengaja satu cocokan sebelum selesai memberi XP penuh tanpa batas.
 */
export function isFullXpRun(
  existing: { completed: boolean } | null,
  completed: boolean,
): boolean {
  if (!existing) return true
  return completed && !existing.completed
}

/**
 * Durasi main minimal yang masuk akal sejak halaman game dirender.
 * Run yang tidak selesai hanya berakhir saat timer habis, jadi minimal
 * GAME_DURATION (dikurangi toleransi jitter timer client).
 */
export const MIN_COMPLETED_PLAY_MS = 8_000
const TIMER_SLACK_MS = 2_000
export function minPlayMs(completed: boolean): number {
  return completed ? MIN_COMPLETED_PLAY_MS : GAME_DURATION * 1000 - TIMER_SLACK_MS
}
