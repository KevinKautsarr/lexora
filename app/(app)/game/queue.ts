// Logika antrian kartu — murni, tanpa React/DOM, supaya gampang di-test dan
// dipakai ulang untuk validasi. MatchMadness.tsx hanya memanggil ini.

import type { WordPair } from './MatchMadness'

export type CardInstance = {
  /** Unik per instance (repetisi ke-1 dan ke-2 dari kata yang sama beda id). */
  instanceId: string
  wordId: string
  indonesian: string
  english: string
}

export const MAX_VISIBLE_SLOTS = 5

/**
 * Apakah kartu kiri & kanan yang dipilih membentuk pasangan yang benar?
 *
 * Kartu kiri (Indonesia) & kanan (Inggris) dari SATU pasang kata berbagi
 * instanceId yang identik (rightOrder dibangun dari objek instance yang sama).
 * Jadi match valid HANYA jika instanceId keduanya sama persis.
 *
 * PENTING: jangan cukup membandingkan wordId. Kata yang sama bisa muncul lebih
 * dari sekali (REPEATS_PER_WORD) dengan instanceId berbeda (w1-0, w1-1). Kalau
 * dua instance itu kebetulan tampil bersamaan, membandingkan wordId membuat
 * kiri-w1-0 cocok dengan kanan-w1-1 → dua pasang keliru dianggap selesai
 * sekaligus. Membandingkan instanceId mencegah bug ini.
 */
export function isValidMatch(
  left: CardInstance | null | undefined,
  right: CardInstance | null | undefined,
): boolean {
  return !!left && !!right && left.instanceId === right.instanceId
}

/**
 * Bangun antrian penuh: tiap pair muncul `repeats` kali, lalu diacak.
 * Urutan acak inilah yang menentukan urutan kemunculan di antrian.
 */
export function buildQueue(
  pairs: WordPair[],
  repeats: number,
  shuffle: <T>(items: T[]) => T[],
): CardInstance[] {
  const instances: CardInstance[] = []
  for (const pair of pairs) {
    for (let rep = 0; rep < repeats; rep++) {
      instances.push({
        instanceId: `${pair.id}-${rep}`,
        wordId: pair.id,
        indonesian: pair.indonesian,
        english: pair.english,
      })
    }
  }
  return shuffle(instances)
}

/**
 * Berapa slot yang boleh tampil sekaligus: minimal dari MAX_VISIBLE_SLOTS
 * dan jumlah kata UNIK. Ini penting — kalau lesson cuma py. 4 kata unik
 * (repeats=2 → 8 instance) tapi slot dipaksa 5, mustahil menghindari dua
 * instance dari kata yang sama tampil bersamaan (pigeonhole). Membatasi
 * slot ke jumlah kata unik menjaga aturan "tidak ada pasangan sama tampil
 * bersamaan" selalu terpenuhi.
 */
export function effectiveSlotCount(uniqueWordCount: number): number {
  return Math.max(0, Math.min(MAX_VISIBLE_SLOTS, uniqueWordCount))
}

/**
 * Cari index instance di `pool` yang wordId-nya TIDAK ada di `excludeWordIds`.
 * Dipakai baik untuk mengisi slot awal maupun mengganti slot yang kosong.
 */
function findNonConflicting(pool: CardInstance[], excludeWordIds: ReadonlySet<string>): number {
  return pool.findIndex((c) => !excludeWordIds.has(c.wordId))
}

/**
 * Isi slot aktif awal dari antrian, satu per satu, sambil menjaga tidak ada
 * dua instance dari wordId yang sama masuk slot aktif bersamaan.
 */
export function initialSlots(
  queue: CardInstance[],
  uniqueWordCount: number,
): {
  active: (CardInstance | null)[]
  waiting: CardInstance[]
} {
  const slotCount = effectiveSlotCount(uniqueWordCount)
  const active: CardInstance[] = []
  const activeWordIds = new Set<string>()
  const pool = [...queue]

  for (let i = 0; i < slotCount; i++) {
    const idx = findNonConflicting(pool, activeWordIds)
    if (idx === -1) break // tidak ada kandidat valid tersisa (seharusnya tak terjadi)
    const [card] = pool.splice(idx, 1)
    active.push(card)
    activeWordIds.add(card.wordId)
  }

  return { active, waiting: pool }
}

/**
 * Cari index instance di `waiting` yang wordId-nya TIDAK sedang tampil di
 * `active` (mencegah dua instance dari kata yang sama terlihat bersamaan).
 *
 * `avoidWordId` = kata yang baru saja dicocokkan. Salinan keduanya ditunda
 * selama masih ada kandidat lain: kalau tidak, kata yang sama langsung muncul
 * lagi di slot yang sama dan pemain cukup mengetuk tempat yang sama tanpa
 * mengingat apa pun. Kalau tinggal kata itu yang tersisa, tetap dipakai.
 *
 * Kalau semua kandidat bentrok, kembalikan -1: slot dibiarkan kosong dulu.
 * Menampilkan salinan kedua di samping salinan pertama membuat dua kartu
 * identik di papan, dan memasangkan salinan yang "salah" dihitung keliru
 * padahal jawabannya benar. Slot kosong diisi lagi oleh replaceMatched()
 * begitu kata itu selesai dicocokkan.
 */
export function pickReplacement(
  active: (CardInstance | null)[],
  waiting: CardInstance[],
  avoidWordId?: string,
): number {
  if (waiting.length === 0) return -1
  const activeWordIds = new Set(
    active.filter((c): c is CardInstance => c !== null).map((c) => c.wordId),
  )
  if (avoidWordId !== undefined) {
    const fresh = findNonConflicting(waiting, new Set(activeWordIds).add(avoidWordId))
    if (fresh !== -1) return fresh
  }
  return findNonConflicting(waiting, activeWordIds)
}

export type SlotState = {
  active: (CardInstance | null)[]
  waiting: CardInstance[]
  rightOrder: (CardInstance | null)[]
}

/**
 * Kosongkan slot kiri & kanan pasangan yang baru cocok, lalu isi semua slot
 * kosong yang bisa diisi dari antrian (termasuk slot yang sebelumnya ditahan
 * karena bentrok). Kartu baru masuk ke baris kiri dan kanan yang berbeda,
 * jadi pasangan baru tidak pernah sebaris; kartu lain tidak berpindah.
 */
export function replaceMatched(
  state: SlotState,
  leftInstanceId: string,
  rightInstanceId: string,
): SlotState {
  const li = state.active.findIndex((c) => c?.instanceId === leftInstanceId)
  if (li === -1) return state
  const rj = state.rightOrder.findIndex((c) => c?.instanceId === rightInstanceId)
  const avoidWordId = state.active[li]!.wordId

  const active = [...state.active]
  const rightOrder = [...state.rightOrder]
  let waiting = state.waiting
  active[li] = null
  if (rj !== -1) rightOrder[rj] = null

  let first = true
  for (;;) {
    const emptyLeft = active.flatMap((c, i) => (c === null ? [i] : []))
    const emptyRight = rightOrder.flatMap((c, i) => (c === null ? [i] : []))
    if (emptyLeft.length === 0 || emptyRight.length === 0 || waiting.length === 0) break

    const idx = pickReplacement(active, waiting, first ? avoidWordId : undefined)
    if (idx === -1) break

    // Utamakan baris pasangan yang baru cocok; baris kiri ≠ kanan supaya
    // pasangan baru tidak sebaris. Kalau tinggal satu baris yang sama
    // (kasus tepi), tetap diisi daripada ronde macet.
    const L = first && emptyLeft.includes(li) ? li : emptyLeft[0]
    const R =
      (first && rj !== -1 && rj !== L ? rj : undefined) ??
      emptyRight.find((r) => r !== L) ??
      emptyRight[0]

    const card = waiting[idx]
    active[L] = card
    rightOrder[R] = card
    waiting = waiting.filter((_, i) => i !== idx)
    first = false
  }

  return { active, waiting, rightOrder }
}

/**
 * Urutan kolom kanan (Inggris) untuk kartu di kolom kiri, TANPA satu pun
 * pasangan berada di baris yang sama (derangement). Selama ini terjaga,
 * penggantian kartu juga tak pernah membuat pasangan sebaris: kartu baru
 * masuk ke baris kiri & kanan pasangan yang baru cocok, dan dua baris itu
 * memang berbeda.
 *
 * - Tanpa `shuffle`: geser satu baris (deterministik) — dipakai untuk render
 *   server pertama, supaya papan sebelum diacak pun tidak membocorkan jawaban.
 * - Dengan `shuffle`: acak ulang sampai tak ada baris yang sejajar (rata-rata
 *   <3 percobaan; batas percobaan jatuh ke versi geser).
 */
export function arrangeRightColumn<T>(
  left: T[],
  shuffle?: (items: T[]) => T[],
): T[] {
  const n = left.length
  if (n < 2) return [...left]
  const rotated = left.map((_, i) => left[(i + 1) % n])
  if (!shuffle) return rotated
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = shuffle(left)
    if (candidate.every((item, i) => item !== left[i])) return candidate
  }
  return rotated
}
